
// ==================================================
// 페이지 로드 후 실행

window.addEventListener('DOMContentLoaded', () => {
  init();
});

// onload / init
const init = () => {
  console.log('페이지 로드 완료');
};





// ==================================================

// panel / storage
class PanelStorage {
  static save(key, value){
    if(!key) return;

    localStorage.setItem(`panel.${key}`, JSON.stringify(value));
  }

  static load(key){
    if(!key) return null;

    const value = localStorage.getItem(`panel.${key}`);

    return value ? JSON.parse(value) : null;
  }

  static remove(key){
    if(!key) return;

    localStorage.removeItem(`panel.${key}`);
  }
}

// panel
class Panel {
  constructor(element, options = {}){
    this.element = element;
    this.container = element.querySelector('.panelContainer');

    this.handle = element.querySelector('.resizeHandle');

    this.options = {
      side: 'right',
      defaultOpen: false,
      defaultWidth: 640,

      minWidth: null,
      maxWidth: null,
      contentMinWidth: 1008, // .mainColumn
      transition: 250,

      dragToOpen: true,
      dragToClose: true,

      openThreshold: 20,
      closeThreshold: 20,

      storageKey: null,
      persistWidth: false, // 사이즈 저장 여부 / 열기 닫기시 사이즈 유지
      restoreWidth: false, // 저장된 사이즈 사용 여부 / 새로 고침해도 사이즈 유지 // 이 값이 true 여야 storageKey 사용 가능

      backdrop: false, // dimmed
      snap: {
        points: [],
        threshold: 12
      },
      // 자동 panel size 조절
      autoFit: {
        enabled: true, // ResizeObserver
        applyConstraints: false,
      },
      ...options
    };

    this.state = {
      // isOpen: !element.classList.contains('isCollapsed'), // 마크업 상태로 open 여부 결정
      // isOpen: this.options.defaultOpen, // 옵션값으로 open 여부 결정

      isOpen: options.hasOwnProperty('defaultOpen') ? this.options.defaultOpen : !element.classList.contains('isCollapsed'),
      isDragging: false,
      isAnimating: false,
      width: this.getInitialWidth(),
      previousTransition: null,
      startX: 0,
      startWidth: 0,
      targetWidth: null,
      rafId: null
    };

    this.backdropElement = null;
    this.resizeObserver = null;

    this.init();
  }

  init(){
    this.bindResize();
    this.bindTransition();
    this.bindAutoFit();

    this.render();
  }

  open(){
    if(this.state.isOpen || this.state.isAnimating){
      return;
    }
    
    this.restoreTransition();
    this.state.isOpen = true;
    // this.createBackdrop();
    this.render();
    this.emit('panel:open');
  }

  close(){
    this.restoreTransition();

    if(!this.state.isOpen || this.state.isAnimating){
      return;
    }

    this.state.isOpen = false;
    this.render();
    this.emit('panel:close');
  }

  toggle(){
    this.state.isOpen ? this.close() : this.open();
    this.emit('panel:toggle');
  }

  setWidth(width){
    this.state.targetWidth = this.clampWidth(width);
    this.requestRender();
    this.emit('panel:resize', {width:this.state.targetWidth});
  }

  setAutoWidth(width){
    this.state.targetWidth = width;
    this.requestRender();
    this.emit('panel:resize', {width});
  }

  requestRender(){
    if(this.state.rafId){
      return;
    }
    this.state.rafId = requestAnimationFrame(() => {
      this.state.rafId = null;
      if(this.state.targetWidth !== null){
        this.state.width = this.state.targetWidth;
        this.state.targetWidth = null;
      }
      this.render();
    });
  }

  restoreTransition(){
    this.container.style.transition = this.state.previousTransition || '';
    this.state.previousTransition = null;
  }

  bindResize(){
    if(!this.handle) return;

    this.handle.addEventListener('pointerdown', this.startResize);
  }

  startResize = e=>{
    e.preventDefault();

    this.state.isDragging = true;
    this.state.startX = e.clientX;
    this.state.startWidth = this.state.width;
    this.element.classList.add('isResizing');
    this.state.previousTransition = this.container.style.transition;
    this.container.style.transition = 'none';

    this.handle.setPointerCapture(e.pointerId);
    this.handle.addEventListener('pointermove', this.resize);
    this.handle.addEventListener('pointerup', this.endResize);
    this.handle.addEventListener('pointercancel', this.endResize);
  }

  resize = e=>{
    const delta = this.getDragDelta(e.clientX);
    if(this.handleDragOpen(delta)){
      return;
    }
    if(this.handleDragClose(e.clientX)){
      return;
    }
    this.setWidth(this.state.startWidth + delta);
  }

  endResize = e=>{
    this.state.isDragging = false;
    this.applySnap();
    this.saveWidth();
    this.restoreTransition();
    this.element.classList.remove('isResizing');

    if(this.handle.hasPointerCapture(e.pointerId)){
      this.handle.releasePointerCapture(e.pointerId);
    }

    this.handle.removeEventListener('pointermove', this.resize);
    this.handle.removeEventListener('pointerup', this.endResize);
    this.handle.removeEventListener('pointercancel', this.endResize);
  }

  handleDragOpen(delta){
    if(!this.options.dragToOpen || this.state.isOpen){
      return false;
    }

    if(delta >= this.options.openThreshold){
      this.open();
      this.cancelResize();

      return true;
    }

    return false;
  }

  handleDragClose(clientX){
    if(!this.state.isOpen){
      return false;
    }
    const isRight = this.options.side === 'right';
    const isClose =  isRight ? clientX >= window.innerWidth - this.options.closeThreshold : clientX <= this.options.closeThreshold;

    if(isClose){
      this.close();
      this.cancelResize();

      return true;
    }

    // console.log(this.state.width);

    return false;
  }

  cancelResize(){
    this.state.isDragging = false;
    this.element.classList.remove('isResizing');
    this.restoreTransition();

    this.handle.removeEventListener('pointermove', this.resize);
    this.handle.removeEventListener('pointerup', this.endResize);
    this.handle.removeEventListener('pointercancel', this.endResize);
  }

  applySnap(){
    const snap = this.options.snap;

    if(!snap.points.length){
      return;
    }

    const point = snap.points.find(value=>{
        return Math.abs(this.state.width - value) <= snap.threshold;
    });

    if(point){
      this.state.width = point;
      this.render();
    }
  }

  bindTransition(){
    this.container.addEventListener('transitionend', () => {
      this.state.isAnimating = false;
    });
  }

  bindAutoFit(){
    if(!this.options.autoFit.enabled || !window.ResizeObserver){
      return;
    }
    const workspace = this.element.closest('.workspace');
    if(!workspace){
        return;
    }
    this.resizeObserver = new ResizeObserver(() => {
      this.fitWidth();
    });
    this.resizeObserver.observe(workspace);
  }

  fitWidth(){
    const workspace = this.element.closest('.workspace');

    if(!workspace){
      return;
    }

    const available = workspace.clientWidth - this.options.contentMinWidth;
    if(this.options.autoFit.applyConstraints){
      const width = this.clampWidth(available);
      if(this.state.width !== width){
        this.setWidth(width);
      }

      return;
    }
    if(this.state.width > available){
      this.setAutoWidth(available);
    }
  }

  // createBackdrop(){
  //   if(!this.options.backdrop || this.backdropElement){
  //     return;
  //   }

  //   this.backdropElement = document.createElement('div');
  //   this.backdropElement.className = 'panelBackdrop';

  //   this.backdropElement.addEventListener('click', () => {
  //     this.close();
  //   });

  //   // document.body.appendChild(this.backdropElement);
  //   const bodyPanel = this.element.closest('.workspace') ?.querySelector('.mainColumn .bodyPanel');
  //   if(bodyPanel){
  //     bodyPanel.appendChild(this.backdropElement);
  //   }
  // }


  saveWidth(){
    if(!this.options.persistWidth || !this.options.storageKey){
      return;
    }
    PanelStorage.save(this.options.storageKey, {width:this.state.width});
  }

  getInitialWidth(){
    if(this.options.restoreWidth && this.options.storageKey){
      const saved = PanelStorage.load(this.options.storageKey);

      if(saved?.width){
        return saved.width;
      }
    }

    return this.options.defaultWidth;
  }

  getDragDelta(clientX){
    return this.options.side === 'right' ? this.state.startX - clientX : clientX - this.state.startX;
  }

  clampWidth(width){
    if(this.options.minWidth !== null){
      width = Math.max(width, this.options.minWidth);
    }

    if(this.options.maxWidth !== null){
      width = Math.min(width, this.options.maxWidth);
    }

    return width;
  }

  emit(name, detail = {}){
    document.dispatchEvent(new CustomEvent(
      name,
      {
        detail: {
          panel: this,
          ...detail
        }
      }
    ));
  }

  render(){
    this.container.style.width = this.state.isOpen ? `${this.state.width}px` : '0px';

    this.element.classList.toggle('isOpen', this.state.isOpen);
    this.element.classList.toggle('isCollapsed', !this.state.isOpen);
  }

  destroy(){
    cancelAnimationFrame(this.state.rafId);

    this.resizeObserver?.disconnect();
    this.backdropElement?.remove();
    this.handle?.removeEventListener('pointerdown', this.startResize);
  }
}

// panel / manager
class PanelManager {
  constructor(options = {}){
    this.options = {
      closeOnEscape: false,
      buttonSelector: '[data-panel-target]',
      ...options
    };

    this.panels = new Map();
    this.activePanel = null;

    this.bindEvents();
  }

  create(selector, options = {}){
    const element = document.querySelector(selector);

    if(!element){
      console.warn(`Panel not found: ${selector}`);

      return null;
    }

    const panel = new Panel(
      element,
      options
    );

    this.panels.set(
      element.id,
      panel
    );

    this.bindPanelEvents(panel);
    if(panel.state.isOpen){
      this.activePanel = panel;
      document.querySelector('.workspace')?.classList.add('isPanelOpend');
    }
    this.createBackdrop(panel);
    this.updateBackdrop();

    return panel;
  }

  get(id){
    return this.panels.get(id);
  }

  // 하나의 Panel 만 Open
  // open(id){
  //   this.closeAll();
  //   const panel = this.get(id);
  //   if(panel){
  //     panel.open();
  //   }
  // }

  open(id){
    const panel = this.get(id);
    if(!panel){
      return;
    }

    document.querySelector('.workspace')?.classList.add('isPanelOpend');
    panel.open();
  }

  close(id){
    const panel = this.get(id);
    if(!panel){
      return;
    }

    document.querySelector('.workspace')?.classList.remove('isPanelOpend');
    panel.close();
  }

  toggle(id){
    const panel = this.get(id);
    if(!panel){
      return;
    }
    panel.toggle();
  }

  closeAll(){
    this.panels.forEach(panel=>{
      if(panel.state.isOpen){
        panel.close();
        document.querySelector('.workspace')?.classList.remove('isPanelOpend');
      }
    });

    this.activePanel = null;
    this.updateBackdrop();
  }

  getOpenPanel(){
    return this.activePanel;
  }

  createBackdrop(panel){
    if(!panel.options.backdrop || this.backdropElement){
      return;
    }

    if(!panel.state.isOpen){
      return;
    }

    const bodyPanel = panel.element.closest('.workspace')?.querySelector('.mainColumn .bodyPanel');
    if(!bodyPanel){
      return;
    }

    this.backdropElement = document.createElement('div');
    this.backdropElement.className = 'panelBackdrop';

    this.backdropElement.addEventListener('click', () => {
      // this.getOpenPanel()?.close();
      this.closeAll();
    });

    bodyPanel.appendChild(this.backdropElement);
  }

  updateBackdrop(){
    const hasOpenPanel =
      [...this.panels.values()].some(panel=>panel.state.isOpen);

    if(!this.backdropElement){
      return;
    }

    this.backdropElement.classList.toggle(
      'isVisible',
      hasOpenPanel
    );
  }

  bindPanelEvents(panel){
    document.addEventListener('panel:open', e=>{
      if(e.detail.panel !== panel){
        return;
      }

      this.activePanel = panel;
      this.createBackdrop(panel);
      this.updateBackdrop();
    });

    document.addEventListener('panel:close', e=>{
      if(e.detail.panel !== panel){
        return;
      }

      if(this.activePanel === panel){
        this.activePanel = null;
      }

      this.updateBackdrop();
    });
  }

  bindEvents(){
    document.addEventListener('click',
      this.handleClick
    );

    if(this.options.closeOnEscape){
      document.addEventListener('keydown',
        this.handleKeydown
      );
    }
  }

  handleClick = e=>{
    const button = e.target.closest(this.options.buttonSelector);
    if(!button){
      return;
    }

    const id = button.dataset.panelTarget;
    const action = button.dataset.panelAction || 'toggle';

    if(!id){
      return;
    }

    switch(action){
      case 'open':
        this.open(id);
        break;

      case 'close':
        this.close(id);
        break;

      default:
        this.toggle(id);
        break;
    }
  }

  handleKeydown = e=>{
    if(e.key !== 'Escape'){
      return;
    }

    const panel = this.getOpenPanel();
    if(panel){
      panel.close();
    }
  }

  destroy(id){
    const panel = this.get(id);

    if(!panel){
      return;
    }

    panel.destroy();
    this.panels.delete(id);
    this.updateBackdrop();

    if(this.activePanel === panel){
      this.activePanel = null;
    }
  }

  destroyAll(){
    this.panels.forEach(panel=>{
      panel.destroy();
    });

    this.panels.clear();
    this.activePanel = null;

    document.removeEventListener('click', this.handleClick);
    document.removeEventListener('keydown', this.handleKeydown);
  }
}

// Breadcrumb
class Breadcrumb {
  static _instanceCount = 0;

  constructor(selector, options = {}) {
    this.element = typeof selector === 'string' ? document.querySelector(selector) : selector;

    if (!this.element) return;

    this.menu = options.menu || window.APP_MENU || [];
    this.currentMenuId = options.currentMenu || this.element.dataset.currentMenu || null;
    this.homeLabel = options.homeLabel || this.element.dataset.homeLabel || 'Home';
    this.homeUrl = options.homeUrl || '/';
    this.navigation = options.navigation || this.element.dataset.navigation || 'page';
    this.onNavigate = options.onNavigate || null;

    this.currentTrail = [];
    this.activeGroup = null;
    this.instanceId = `breadcrumb-${++Breadcrumb._instanceCount}`;

    this.handleClick = this.handleClick.bind(this);
    this.handleKeydown = this.handleKeydown.bind(this);
    this.handleOutsideClick = this.handleOutsideClick.bind(this);

    Breadcrumb.instances.set(this.element.dataset.breadcrumb, this);

    this.init();
  }
  init() {
    this.findCurrentMenu();
    this.render();
    this.bindEvents();
  }

  /* 현재 메뉴 검색
   * 최종 메뉴 ID만 전달하면 부모 메뉴 자동 탐색 */
  findCurrentMenu() {
    const search = (nodes, parentTrail = []) => {
      for (const node of nodes) {
        const trail = [...parentTrail, node];

        if (node.id === this.currentMenuId) return trail;

        if (node.children?.length) {
          const result = search(node.children, trail);
          if (result) return result;
        }
      }
      return null;
    };
    this.currentTrail = this.currentMenuId ? search(this.menu) || [] : [];
    if (this.currentMenuId && !this.currentTrail.length) {
      console.warn(`Breadcrumb: 메뉴 ID "${this.currentMenuId}"를 찾을 수 없습니다.`);
    }
  }

  /* HTML 특수문자 처리 */
  escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  /* Breadcrumb 렌더링 */
  render() {
    let html = '';
    html += this.renderGroup({
      label: this.homeLabel,
      children: this.menu,
      depth: 0,
      isHome: true
    });

    this.currentTrail.forEach((node, index) => {
      const siblings = index === 0 ? this.menu : (this.currentTrail[index - 1].children || []);
      html += this.renderGroup({
        label: node.label,
        children: siblings,
        depth: index + 1,
        isCurrent: index === this.currentTrail.length - 1
      });
    });
    this.element.innerHTML = html;
  }

  /* Breadcrumb 그룹 생성 */
  renderGroup({ label, children, depth, isHome = false, isCurrent = false }) {
    const menuId = `${this.instanceId}-menu-${depth}`;

    return `
      <div class="group ${isHome ? 'depthHome' : `depth${depth}`}">
        <button type="button"
          class="menuButton ${isCurrent ? 'isCurrent' : ''}"
          aria-expanded="false"
          aria-controls="${menuId}">
          <span class="label">${this.escapeHTML(label)}</span>
        </button>
        <div class="menuArea" id="${menuId}">
          ${this.renderMenuList(children, depth + 1, isHome)}
        </div>
      </div>
    `;
  }

  /* 메뉴 목록 생성
   * Home만 하위 메뉴를 재귀적으로 표시 */
  renderMenuList(items, depth = 1, isHome = false) {
    if (!items?.length) return '';

    return `
      <ul class="menuDepth depth${depth}">
        ${items.map(item => {
          const hasChildren = !!item.children?.length;
          const isCurrent = item.id === this.currentMenuId;
          const url = item.url ? this.escapeHTML(item.url) : '';

          return `
            <li class="menuDepthLi depth${depth}">
              <button type="button"
                class="linkButton depth${depth}
                  ${!item.url ? 'isNotLinked' : ''}
                  ${isCurrent ? 'isCurrent' : ''}"
                data-menu-id="${this.escapeHTML(item.id)}"
                ${url ? `data-href="${url}"` : ''}
                ${isHome && hasChildren ? 'aria-haspopup="true"' : ''}
                aria-expanded="false"
                ${isCurrent ? 'aria-current="page"' : ''}>
                <span class="label">${this.escapeHTML(item.label)}</span>
              </button>
              ${isHome && hasChildren
                ? this.renderMenuList(item.children, depth + 1, true)
                : ''}
            </li>
          `;
        }).join('')}
      </ul>
    `;
  }

  /* 이벤트 등록 */
  bindEvents() {
    this.element.addEventListener('click', this.handleClick);
    this.element.addEventListener('keydown', this.handleKeydown);
    document.addEventListener('click', this.handleOutsideClick);
  }

  /* 클릭 처리 */
  handleClick(event) {
    const menuButton = event.target.closest('.menuButton');
    const linkButton = event.target.closest('.linkButton');

    // Breadcrumb 버튼
    if (menuButton && this.element.contains(menuButton)) {
      const group = menuButton.closest('.group');
      const isOpen = group.classList.contains('isActive');

      this.closeAll();

      if (!isOpen) {
        group.classList.add('isActive');
        menuButton.setAttribute('aria-expanded', 'true');
        this.activeGroup = group;

        // Home 클릭 시 전체 하위 메뉴 펼치기
        if (group.classList.contains('depthHome')) {
          group.querySelectorAll('.menuDepth').forEach(menu => {
            if (menu.parentElement.closest('.menuDepth')) {
              menu.classList.add('isOpen');
            }
          });

          group.querySelectorAll('.linkButton[aria-haspopup="true"]').forEach(button => {
            button.setAttribute('aria-expanded', 'true');
          });
        }
      }

      return;
    }

    // 메뉴 항목
    if (linkButton && this.element.contains(linkButton)) {
      const href = linkButton.dataset.href;

      if (href) {
        this.navigate(href, linkButton.dataset.menuId);
        return;
      }

      // Home에서만 하위 메뉴 펼침
      const group = linkButton.closest('.group');
      if (!group?.classList.contains('depthHome')) return;

      const li = linkButton.closest('.menuDepthLi');
      const childMenu = li?.querySelector(':scope > .menuDepth');

      if (childMenu) {
        const isOpen = childMenu.classList.contains('isOpen');

        childMenu.classList.toggle('isOpen', !isOpen);
        linkButton.setAttribute('aria-expanded', String(!isOpen));
      }
    }
  }

  /* 페이지 이동 */
  navigate(url, menuId) {
    const detail = { url, menuId, breadcrumb: this };

    if (typeof this.onNavigate === 'function') {
      this.onNavigate(detail);
    }

    if (this.navigation === 'spa') {
      window.history.pushState({ menuId }, '', url);

      document.dispatchEvent(
        new CustomEvent('breadcrumb:navigate', { detail })
      );
      return;
    }

    window.location.href = url;
  }

  /* 키보드 접근성 */
  handleKeydown(event) {
    const button = event.target.closest('.menuButton, .linkButton');
    if (!button || !this.element.contains(button)) return;

    const group = button.closest('.group');

    // ESC : 메뉴 닫기 및 원래 버튼으로 포커스
    if (event.key === 'Escape') {
      event.preventDefault();
      const menuButton = group?.querySelector(':scope > .menuButton');
      this.closeAll();
      menuButton?.focus();
      return;
    }

    // Breadcrumb 버튼 : 아래 방향으로 첫 메뉴 이동
    if (button.classList.contains('menuButton')) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          if (!group.classList.contains('isActive')) {
            group.querySelector(':scope > .menuButton').click();
          }
          this.getVisibleButtons(group)[0]?.focus();
        }
      }
      return;
    }

    const buttons = this.getVisibleButtons(group);
    const index = buttons.indexOf(button);

    // 위 / 아래 : 같은 메뉴 항목 이동
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown'
        ? (index + 1) % buttons.length
        : (index - 1 + buttons.length) % buttons.length;

      buttons[next]?.focus();
      return;
    }

    // 오른쪽 : Home 하위 메뉴 펼치기
    if (event.key === 'ArrowRight' && group?.classList.contains('depthHome')) {
      const li = button.closest('.menuDepthLi');
      const childMenu = li?.querySelector(':scope > .menuDepth');

      if (childMenu) {
        event.preventDefault();
        childMenu.classList.add('isOpen');
        button.setAttribute('aria-expanded', 'true');
        childMenu.querySelector(':scope > .menuDepthLi > .linkButton')?.focus();
      }
      return;
    }

    // 왼쪽 : Home 하위 메뉴 접기
    if (event.key === 'ArrowLeft' && group?.classList.contains('depthHome')) {
      const parentMenu = button.closest('.menuDepth')?.parentElement;
      const parentButton = parentMenu?.querySelector(':scope > .linkButton');

      if (parentMenu?.classList.contains('isOpen')) {
        event.preventDefault();
        parentMenu.classList.remove('isOpen');
        parentButton?.setAttribute('aria-expanded', 'false');
        parentButton?.focus();
      }
    }
  }

  /* 현재 표시된 메뉴 버튼 조회 */
  getVisibleButtons(group) {
    if (!group) return [];

    return [...group.querySelectorAll('.menuArea .linkButton')]
      .filter(button => button.getClientRects().length > 0);
  }

  /* 외부 클릭 */
  handleOutsideClick(event) {
    if (!this.element.contains(event.target)) {
      this.closeAll();
    }
  }

  /* 모든 메뉴 닫기 */
  closeAll() {
    this.element.querySelectorAll('.group.isActive').forEach(group => {
      group.classList.remove('isActive');
      group.querySelector(':scope > .menuButton')
        ?.setAttribute('aria-expanded', 'false');
    });

    this.element.querySelectorAll('.menuDepth.isOpen').forEach(menu => {
      menu.classList.remove('isOpen');
    });

    this.element.querySelectorAll('.linkButton[aria-expanded]').forEach(button => {
      button.setAttribute('aria-expanded', 'false');
    });

    this.activeGroup = null;
  }

  /* 현재 메뉴 동적 변경 */
  setCurrentMenu(menuId) {
    this.currentMenuId = menuId;
    this.findCurrentMenu();
    this.closeAll();
    this.render();
  }

  /* 인스턴스 제거 */
  destroy() {
    if (!this.element) return;

    this.closeAll();

    this.element.removeEventListener('click', this.handleClick);
    this.element.removeEventListener('keydown', this.handleKeydown);
    document.removeEventListener('click', this.handleOutsideClick);

    this.element.innerHTML = '';
    this.element = null;

    Breadcrumb.instances.delete(this.element.dataset.breadcrumb);
  }

  /* 페이지의 모든 Breadcrumb 자동 초기화 */
  static initAll(options = {}) {
    return [...document.querySelectorAll('[data-breadcrumb]')].map(element => {
      return new Breadcrumb(element, {
        ...options,
        currentMenu: element.dataset.currentMenu || options.currentMenu,
        homeLabel: element.dataset.homeLabel || options.homeLabel,
        navigation: element.dataset.navigation || options.navigation
      });
    });
  }

  // 인스턴스 관리
  static instances = new Map();

  // data-breadcrumb 값으로 메뉴 변경
  static setCurrentMenu(name, menuId) {
    const instance = this.instances.get(name);

    if (!instance) {
      console.warn(`Breadcrumb "${name}"을 찾을 수 없습니다.`);
      return;
    }

    instance.setCurrentMenu(menuId);
  }
}

// TabMenu
class TabMenu {
  constructor(element) {
    this.tabMenu = element;
    this.buttons = this.tabMenu.querySelectorAll(':scope > .tabButtons .tabButton');
    this.contents = this.tabMenu.querySelectorAll(':scope > .tabContent');
    this.init();
  }
  init() {
    this.buttons.forEach((button, index) => {
      button.addEventListener('click', () => {
        this.activateTab(index);
      });
    });
  }

  activateTab(index) {
    this.buttons.forEach(btn => {
      btn.classList.remove('isActive');
    });
    this.contents.forEach(content => {
      content.classList.remove('isActive');
    });
    this.buttons[index].classList.add('isActive');
    this.contents[index].classList.add('isActive');

    // DropdownAnchorPlugin
    document.dispatchEvent(
      new CustomEvent('layoutChanged',{
        detail:{
          target:this.contents[index]
        }
      })
    );
  }
}

// form / range
class RangeSlider {
  constructor(root, options = {}) {
    this.root = root;

    this.options = {
      min: Number(root.dataset.min ?? 0),
      max: Number(root.dataset.max ?? 100),
      value: Number(root.dataset.value ?? 0),
      disabled: root.dataset.disabled === "true",
      ...options,
    };

    // state
    this.state = {
      value: this.options.value,
      dragging: false,
      disabled: this.options.disabled,
    };

    // elements
    this.el = {
      input: root.querySelector(".slider__input"),
      track: root.querySelector(".slider__track"),
      fill: root.querySelector(".slider__fill"),
      thumb: root.querySelector(".slider__thumb"),
      value: root.querySelector(".slider__value"),
    };

    this.init();
  }

  // init
  init() {
    this.setupInput();
    this.bindEvents();
    this.applyDisabledState();
    this.render();
  }

  setupInput() {
    const { min, max, value } = this.options;

    this.el.input.min = min;
    this.el.input.max = max;
    this.el.input.value = value;
  }

  // events
  bindEvents() {
    this.el.input.addEventListener("input", (e) => {
      if (this.state.disabled) return;
      this.setValue(Number(e.target.value));
    });

    this.el.thumb.addEventListener("pointerdown", (e) => {
      if (this.state.disabled) return;

      this.state.dragging = true;
      this.el.thumb.setPointerCapture(e.pointerId);
    });

    window.addEventListener("pointermove", (e) => {
      if (this.state.disabled) return;
      if (!this.state.dragging) return;

      this.updateFromPointer(e.clientX);
    });

    window.addEventListener("pointerup", () => {
      this.state.dragging = false;
    });

    this.el.track.addEventListener("click", (e) => {
      if (this.state.disabled) return;

      this.updateFromPointer(e.clientX);
    });
  }

  // core logic
  updateFromPointer(clientX) {
    const rect = this.el.track.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;

    const clamped = Math.max(0, Math.min(1, ratio));

    const value =
      this.options.min + clamped * (this.options.max - this.options.min);

    this.setValue(value);
  }

  setValue(value) {
    if (this.state.disabled) return;

    const v = Math.round(value);

    this.state.value = v;
    this.el.input.value = v;

    this.render();
  }

  // render
  render() {
    const { min, max } = this.options;
    const percent =
      ((this.state.value - min) / (max - min)) * 100;

    this.el.fill.style.width = `${percent}%`;
    this.el.thumb.style.left = `${percent}%`;
    this.el.value.textContent = this.state.value;
  }

  // disabled
  setDisabled(state) {
    this.state.disabled = Boolean(state);
    this.applyDisabledState();
  }

  applyDisabledState() {
    const { disabled } = this.state;

    this.root.classList.toggle("is-disabled", disabled);
    this.el.input.disabled = disabled;

    if (disabled) {
      this.state.dragging = false;
    }
  }
}





// ==================================================

// AccordionJob
class AccordionJob {
  constructor(selector) {
    this.accordions = document.querySelectorAll(selector);
    this.init();
  }
  init() {
    this.accordions.forEach(button => {
      button.addEventListener(
        'click',
        () => this.toggle(button)
      );
    });
  }

  toggle(button) {
    const detailArea = button.closest('.detailArea');
    const accordion = detailArea.querySelector('.infoJobSkill');
    const isExpand = accordion.classList.contains('isExpand');

    // 접기
    if (isExpand) {
      accordion.classList.remove('isExpand');
      accordion.classList.add('isCollapse');

      button.classList.remove('isExpand');
      button.classList.add('isCollapse');
    }

    // 펼치기
    else {
      accordion.classList.remove('isCollapse');
      accordion.classList.add('isExpand');

      button.classList.remove('isCollapse');
      button.classList.add('isExpand');
    }
  }
}

// Accordion
class Accordion {
  constructor(root, options = {}) {
    this.root = root;
    this.items = [...root.querySelectorAll('.accordion')];

    // get items() {
    //   return [...this.root.querySelectorAll('.accordion')];
    // }

    this.options = {
      expandText: '접기',
      collapseText: '펼치기',
      easing: 'ease',

      ...options
    };

    this.isToggleAll = root.classList.contains('toggleAll');

    this.onClick = this.handleClick.bind(this);
    this.onChange = this.handleChange.bind(this);

    this.init();
  }

  static init(selector = '[data-ui="accordions"]', options) {
    return [...document.querySelectorAll(selector)].map(
      (root) => new Accordion(root, options)
    );
  }

  // INIT
  init() {
    if (!this.items.length) return;

    this.bindEvents();
    this.setupInitialState();
  }

  // EVENTS
  bindEvents() {
    if (this.root.__accordionBound) return;

    this.root.__accordionBound = true;

    this.root.addEventListener('click', this.onClick);
    this.root.addEventListener('change', this.onChange);
  }

  handleClick(e) {
    const trigger = e.target.closest('[data-ui="accordionTrigger"]');
    if (!trigger || !this.root.contains(trigger)) return;

    const item = trigger.closest('.accordion');
    if (!item) return;

    if (this.isCheckbox(trigger)) return;

    this.toggle(item);
  }

  handleChange(e) {
    const trigger = e.target.closest('[data-ui="accordionTrigger"]');
    if (!trigger || !this.root.contains(trigger)) return;

    if (!this.isCheckbox(trigger)) return;

    const item = trigger.closest('.accordion');
    if (!item) return;

    this.setExpanded(item, trigger.checked);
  }

  // INITIAL STATE
  setupInitialState() {
    // init 에서 선언 됐지만
    // setupInitialState() 를 직접 호출 하는 API가 생겼을대 대비해서 한번 더 호출
    if (!this.items.length) return;

    const expandedItems = this.items.filter((item) =>
      item.classList.contains('isExpand')
    );

    if (this.isToggleAll && expandedItems.length > 1) {
      expandedItems.forEach((item, idx) => {
        this.setExpanded(item, idx === expandedItems.length - 1, false);
      });
      return;
    }

    this.items.forEach((item) => {
      this.setExpanded(item, item.classList.contains('isExpand'), false);
    });
  }

  // CORE API
  toggle(item) {
    this.setExpanded(item, !item.classList.contains('isExpand'));
  }

  setExpanded(item, expanded, animate = true) {
    if (this.isToggleAll && expanded) {
      this.items.forEach((el) => {
        if (el !== item) this.collapse(el, animate);
      });
    }

    expanded ? this.expand(item, animate) : this.collapse(item, animate);
  }

  //  NEW: expandAll / collapseAll
  expandAll(animate = true) {
    this.items.forEach((item) => {
      this.expand(item, animate);
    });
  }

  collapseAll(animate = true) {
    this.items.forEach((item) => {
      this.collapse(item, animate);
    });
  }

  // EXPAND / COLLAPSE
  expand(item, animate = true) {
    const body = this.getBody(item);
    if (!body) return;

    item.classList.add('isExpand');
    item.classList.remove('isCollapse');

    this.syncTrigger(item, true);

    if (!animate) {
      body.style.height = 'auto';
      return;
    }

    body.style.transition = `height ${this.options.duration}ms ${this.options.easing}`;
    body.style.height = '0px';

    requestAnimationFrame(() => {
      body.style.height = `${body.scrollHeight}px`;
    });

    body.addEventListener('transitionend', () => {
      body.style.height = 'auto';
      body.style.transition = '';
    }, { once:true });
  }

  collapse(item, animate = true) {
    const body = this.getBody(item);
    if (!body) return;

    item.classList.remove('isExpand');
    item.classList.add('isCollapse');

    this.syncTrigger(item, false);

    if (!animate) {
      body.style.height = '0px';
      return;
    }

    body.style.transition = `height ${this.options.duration}ms ${this.options.easing}`;
    body.style.height = `${body.scrollHeight}px`;

    requestAnimationFrame(() => {
      body.style.height = '0px';
    });
    body.addEventListener('transitionend', () => {
      body.style.transition = '';
    }, { once:true });
  }

  // TRIGGER
  getTrigger(item) {
    return item.querySelector('[data-ui="accordionTrigger"]');
  }
  getLabel(item) {
    return item.querySelector('[data-ui="accordionTriggerLabel"]');
  }
  isCheckbox(trigger) {
    return trigger.tagName === 'INPUT' && trigger.type === 'checkbox';
  }
  syncTrigger(item, expanded) {
    const trigger = this.getTrigger(item);
    const label = this.getLabel(item);

    if (!trigger) return;
    if (this.isCheckbox(trigger)) {
      trigger.checked = expanded;
    }

    // trigger.setAttribute('aria-expanded', expanded);
    trigger.setAttribute('aria-expanded', expanded ? 'true' : 'false');

    if (!label) return;
    if (label) {label.textContent = expanded ? this.options.expandText : this.options.collapseText;}
  }

  // HELPERS
  getBody(item) {
    return item.querySelector('.accordionBody');
  }

  // DESTROY
  destroy() {
    this.root.removeEventListener('click', this.onClick);
    this.root.removeEventListener('change', this.onChange);

    delete this.root.dataset.accordionBound;
  }

  refresh() {
    this.items = [...this.root.querySelectorAll('.accordion')];
    this.setupInitialState();
  }
}

const TooltipConst = {
    CLASS: {
        TOOLTIP: 'tooltip',
        CONTENT: 'tooltipContent',
        ACTIVE: 'isActive'
    },
    DEFAULT: {
        CASE: 'case1',
        ALIGN: 'center',
        POSITION: 'top',
        OFFSET: 0,
        VIEWPORT_PADDING: 0,
        HIDE_DELAY: 200
    }
};

// Tooltip / dataset
class Tooltip {
  constructor(options = {}) {
    this.options = {
      containerSelector: '.bodyPanel, .panel',
      offset: TooltipConst.DEFAULT.OFFSET,
      viewportPadding: TooltipConst.DEFAULT.VIEWPORT_PADDING,
      defaultCase: TooltipConst.DEFAULT.CASE,
      defaultAlign: TooltipConst.DEFAULT.ALIGN,
      defaultPosition: TooltipConst.DEFAULT.POSITION,
      hideDelay: TooltipConst.DEFAULT.HIDE_DELAY,
      ...options
    };

    this.button = null;
    this.tooltip = null;
    this.container = null;
    this.hideTimer = null;
    this.resizeObserver = null;

    this.bind();
  }

  bind() {
    document.addEventListener('mouseover', e => {
      const button = this.getTrigger(e.target);
      if (!button) return;
      clearTimeout(this.hideTimer);
      this.show(button);
    });

    document.addEventListener('mouseout', e => {
      const button = this.getTrigger(e.target);
      if (!button) return;
      this.delayHide();
    });

    document.addEventListener('focusin', e => {
      const button = this.getTrigger(e.target);
      if (!button) return;
      this.show(button);
    });

    document.addEventListener('focusout', e => {
      const button = this.getTrigger(e.target);
      if (!button) return;
      this.hide();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.hide();
    });

    window.addEventListener('resize', () => {
      if (this.tooltip) this.update();
    });

    document.addEventListener('scroll', () => {
      if (this.tooltip) this.update();
    }, true);
  }

  show(button) {
    if (!button) return;

    clearTimeout(this.hideTimer);
    if (this.button === button && this.tooltip) {
      this.update();
      return;
    }
    this.hide();
    this.button = button;
    this.container = this.getContainer(button);
    this.create();
    this.update();
    this.observe();
  }

  hide() {
    if (!this.tooltip) return;

    clearTimeout(this.hideTimer);
    this.unobserve();
    this.destroy();

    this.button = null;
    this.container = null;
  }

  delayHide() {
    clearTimeout(this.hideTimer);

    this.hideTimer = setTimeout(() => {
      this.hide();
    }, this.options.hideDelay);
  }

  create() {
    const tooltipCase = this.button.dataset.tooltipCase || this.options.defaultCase;
    const align = this.button.dataset.tooltipAlign || this.options.defaultAlign;
    const position = this.button.dataset.tooltipPosition || this.options.defaultPosition;

    this.tooltip = document.createElement('div');
    this.tooltip.className = `${TooltipConst.CLASS.TOOLTIP} typeText ${tooltipCase} ${align} ${position} ${TooltipConst.CLASS.ACTIVE}`;
    this.tooltip.innerHTML = `<span class="${TooltipConst.CLASS.CONTENT}">${this.getContent()}</span>`;

    this.tooltip.addEventListener('mouseenter', () => {
      clearTimeout(this.hideTimer);
    });

    this.tooltip.addEventListener('mouseleave', () => {
      this.delayHide();
    });

    document.body.appendChild(this.tooltip);
  }

  destroy() {
    if (!this.tooltip) return;

    this.tooltip.remove();
    this.tooltip = null;
  }

  getContent() {
    return (this.button.dataset.tooltip || '').replace(/\s*\|\s*/g, '<br>');
  }

  getContainer(button) {
    return button.closest(this.options.containerSelector) || document.body;
  }

  getAvailableSpace(rects) {
    return {
      left: rects.button.left - rects.container.left,
      right: rects.container.right - rects.button.right,
      top: rects.button.top - rects.container.top,
      bottom: rects.container.bottom - rects.button.bottom
    };
  }

  getTrigger(target) {
    return target instanceof Element ? target.closest('[data-tooltip]') : null;
  }

  observe() {
    if (!this.tooltip || !window.ResizeObserver) return;

    this.resizeObserver = new ResizeObserver(() => {
      this.update();
    });

    this.resizeObserver.observe(this.tooltip);
  }

  unobserve() {
    if (!this.resizeObserver) return;

    this.resizeObserver.disconnect();
    this.resizeObserver = null;
  }

  update() {
    if (!this.tooltip || !this.button) return;

    const rects = this.measure();
    const placement = this.findBestPlacement(rects);

    // console.log('update placement', placement);

    this.applyPlacement(placement);
  }

  measure() {
    return {
      button: this.button.getBoundingClientRect(),
      tooltip: this.tooltip.getBoundingClientRect(),
      container: this.container.getBoundingClientRect()
    };
  }

  buildCandidates(align, position) {
    const oppositeAlign = {
      left: 'right',
      right: 'left',
      center: 'center'
    }[align];

    const oppositePosition = position === 'top' ? 'bottom' : 'top';

    return [
      { align, position },
      { align, position: oppositePosition },
      { align: oppositeAlign, position },
      { align: oppositeAlign, position: oppositePosition },
      { align: 'center', position },
      { align: 'center', position: oppositePosition }
    ];
  }

  findBestPlacement(rects) {
    const space = this.getAvailableSpace(rects);
    const autoAlign =
      space.left < rects.tooltip.width + this.options.offset ? 'right' :
      space.right < rects.tooltip.width + this.options.offset ? 'left' :
      'center';

    const autoPosition = space.top < rects.tooltip.height + this.options.offset ? 'bottom' : 'top';
    const align = this.button.dataset.tooltipAlign || autoAlign;
    const position = this.button.dataset.tooltipPosition || autoPosition;
    const candidates = this.buildCandidates(align, position);

    let best = null;
    for (const candidate of candidates) {
      const placement = this.calcPlacement(rects, candidate);
      const overflow = this.calcOverflow(placement, rects.container);
      const result = {
        ...placement,
        overflow
      };

      if (!best || overflow.total < best.overflow.total) {
        best = result;
        // 완전히 들어가는 경우라도 바로 종료하지 않는다.
        // 후보 순서(buildCandidates)가 우선순위를 결정하므로
        // 더 좋은 후보가 있는지 끝까지 확인한다.
      }
    }

    return best;
  }

  calcPlacement(rects, candidate) {
    const { button, tooltip } = rects;

    let left = 0;
    let top = 0;

    if (candidate.align === 'left') {
      // left = button.left - tooltip.width - this.options.offset;
      left = button.right - tooltip.width - this.options.offset;
    } else if (candidate.align === 'right') {
      // left = button.right + this.options.offset;
      // 버튼 left + option gap + 버튼 사이즈의 50% - 폴리곤 위치값 (12)
      left = button.left + this.options.offset + (button.width / 2) - 12;
    } else {
      left = button.left + (button.width - tooltip.width) / 2;
    }

    if (candidate.position === 'bottom') {
      top = button.bottom + this.options.offset;
    } else {
      top = button.top - tooltip.height - this.options.offset;
    }

    return {
      align: candidate.align,
      position: candidate.position,
      left: left + window.scrollX,
      top: top + window.scrollY
    };
  }

  calcOverflow(position, container) {
    const padding = this.options.viewportPadding;
    const width = this.tooltip.offsetWidth;
    const height = this.tooltip.offsetHeight;

    const left = Math.max(container.left + padding - position.left, 0);
    const right = Math.max(position.left + width - container.right + padding, 0);
    const top = Math.max(container.top + padding - position.top, 0);
    const bottom = Math.max(position.top + height - container.bottom + padding, 0);

    return {
      left,
      right,
      top,
      bottom,
      total: left + right + top + bottom
    };
  }

  applyPlacement(placement) {
    if (!placement) return;

    this.tooltip.classList.remove('left', 'center', 'right', 'top', 'bottom');

    if (placement.align) this.tooltip.classList.add(placement.align);
    if (placement.position) this.tooltip.classList.add(placement.position);

    this.tooltip.style.left = `${placement.left}px`;
    this.tooltip.style.top = `${placement.top}px`;

    // console.log('apply placement', placement);
  }
}

// Tooltip / TooltipArray
class TooltipArray {
  constructor() {
    this.tooltip = null;
    this.target = null;

    this.bindEvents();
  }

  createTooltip(className = 'tooltip') {
    const tooltip = document.createElement('div');
    tooltip.className = className;

    return tooltip;
  }

  updatePosition() {
    if (!this.tooltip || !this.target) return;

    const tooltipRect = this.tooltip.getBoundingClientRect();
    const targetRect = this.target.getBoundingClientRect();
    const gap = 8;

    let left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
    let top = targetRect.bottom + gap;

    // viewport 기준
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (left + tooltipRect.width > viewportWidth - gap) {
      left = viewportWidth - tooltipRect.width - gap;
    }

    if (left < gap) {
      left = gap;
    }

    // 아래 공간 부족하면 위로
    if (top + tooltipRect.height > viewportHeight - gap) {
      top = targetRect.top - tooltipRect.height - gap;
    }

    if (top < gap) {
      top = gap;
    }

    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${top}px`;
  }

  render(arr) {
    const listHtml = arr
      .map(({ name, status, value }) => {
        const statusClass = status === 'down' ? 'isDown' : 'isUp';

        return `
          <div class="row">
            <dt>${name}</dt>
            <dd>
              <span class="rateIndex ${statusClass}">${value}</span>
            </dd>
          </div>
        `;
      })
      .join('');

    this.tooltip.innerHTML = `
      <button type="button" class="button iconOnly buttonClose size8">툴팁 닫기</button>
      <dl>
        ${listHtml}
      </dl>
    `;
  }

  show(target, arr) {
    // 기존 툴팁 제거
    this.hide();
    this.target = target;
    this.target.classList.add('isTooltipActive');

    const tooltipClass = target.dataset.tooltipClass || 'tooltip';

    // 생성 후 body에 추가
    this.tooltip = this.createTooltip(tooltipClass);
    document.body.appendChild(this.tooltip);

    this.render(arr);
    this.tooltip.classList.add('isActive');

    this.updatePosition();

    const tooltipRect = this.tooltip.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const gap = 8;

    let left = window.scrollX + targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;

    let top = window.scrollY + targetRect.bottom + gap;

    const viewportLeft = window.scrollX;
    const viewportRight = window.scrollX + window.innerWidth;
    const viewportTop = window.scrollY;
    const viewportBottom = window.scrollY + window.innerHeight;

    if (left + tooltipRect.width > viewportRight - gap) {
      left = viewportRight - tooltipRect.width - gap;
    }

    if (left < viewportLeft + gap) {
      left = viewportLeft + gap;
    }

    if (top + tooltipRect.height > viewportBottom - gap) {
      top = window.scrollY + targetRect.top - tooltipRect.height - gap;
    }

    if (top < viewportTop + gap) {
      top = viewportTop + gap;
    }

    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${top}px`;
  }

  hide() {
    if (this.target) {
      this.target.classList.remove('isTooltipActive');
      this.target = null;
    }
    
    if (!this.tooltip) return;

    this.tooltip.remove();
    this.tooltip = null;
  }

  bindEvents() {
    document.addEventListener('click', e => {
      const cell = e.target.closest('[data-tooltip-arr]');
      // 닫기 버튼
      if (e.target.closest('.buttonClose')) {
        this.hide();
        return;
      }

      // 툴팁 열기
      if (cell) {
        // 같은 버튼 클릭 → 닫기
          if (this.target === cell) {
            this.hide();
            return;
          }
        const arr = JSON.parse(cell.dataset.tooltipArr || '[]');
        this.show(cell, arr);
        return;
      }

      // 툴팁 내부 클릭
      if (this.tooltip && this.tooltip.contains(e.target)) {
        return;
      }

      // 바깥 클릭
      this.hide();
    });

    window.addEventListener('scroll', () => {
      this.updatePosition();
    }, true);   // true를 권장

    window.addEventListener('resize', () => {
      this.updatePosition();
    });

    // mouse event : over/out
    /*
    document.addEventListener('mouseover', e => {
      const cell = e.target.closest('[data-members]');
      if (!cell) return;
      const members = JSON.parse(cell.dataset.members || '[]');
      this.show(cell, members);
    });

    document.addEventListener('mouseout', e => {
      const cell = e.target.closest('[data-members]');
      if (!cell) return;
      this.hide();
    });
    */
  }
}

// Tooltip / clone
class TooltipClone {
  constructor() {
    this.tooltip = null;
    this.currentButton = null;
    this.currentScrollContainer = null;
    this.removeTimer = null;
    this.gap = 8;

    // 실제 레이아웃 스크롤 영역
    this.scrollContainerSelectors = [
      '.bodyPanel',
      '.panelBody',
    ];

    this.handleScroll = () => {
      if (!this.tooltip) return;

      requestAnimationFrame(() => {
        this.positionTooltip();
      });
    };

    this.bindEvents();

    window.addEventListener('resize', () => {
      this.positionTooltip();
    });
  }

  bindEvents() {
    document.addEventListener('mouseover', (e) => {
      const button = e.target.closest('[data-tooltip-clone-button]');

      if (!button) return;

      if (this.currentButton === button) {
        this.cancelRemove();
        return;
      }

      this.createTooltip(button);
    });

    document.addEventListener('mouseout', (e) => {
      const button = e.target.closest('[data-tooltip-clone-button]');

      if (!button) return;

      this.scheduleRemove();
    });
  }

  createTooltip(button) {
    this.removeTooltip();

    const key = button.dataset.tooltipCloneButton;
    const content = document.querySelector(`[data-tooltip-clone-content="${key}"]`);

    if (!content) return;

    const tooltip = document.createElement('div');

    tooltip.className = 'tooltip typeClone isActive';
    tooltip.innerHTML = content.innerHTML;

    document.body.appendChild(tooltip);

    tooltip.addEventListener('mouseenter', () => {
      this.cancelRemove();
    });

    tooltip.addEventListener('mouseleave', () => {
      this.scheduleRemove();
    });

    this.tooltip = tooltip;
    this.currentButton = button;
    this.bindScrollContainer(button);
    this.positionTooltip();
  }

  bindScrollContainer(button) {
    const selectors = this.scrollContainerSelectors.join(',');
    const container = button.closest(selectors);

    if (!container) return;

    this.currentScrollContainer = container;
    container.addEventListener(
      'scroll',
      this.handleScroll,
      { passive: true }
    );
  }

  unbindScrollContainer() {
    if (!this.currentScrollContainer) return;

    this.currentScrollContainer.removeEventListener(
      'scroll',
      this.handleScroll
    );

    this.currentScrollContainer = null;
  }

  positionTooltip() {
    if (!this.tooltip || !this.currentButton) return;

    const tooltip = this.tooltip;
    const button = this.currentButton;
    const buttonRect = button.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();

    let top;
    let left;

    tooltip.classList.remove(
      'is-top',
      'is-bottom',
      'arrow-left',
      'arrow-right'
    );

    // -------------------------
    // 세로 위치
    // -------------------------

    const spaceBelow = window.innerHeight - buttonRect.bottom;
    if ( spaceBelow >= tooltipRect.height + this.gap) {
      top = buttonRect.bottom + this.gap;
      tooltip.classList.add('is-bottom');
    } else {
      top = buttonRect.top - tooltipRect.height - this.gap;
      tooltip.classList.add('is-top');
    }

    // -------------------------
    // 가로 위치
    // -------------------------
    const spaceRight = window.innerWidth - buttonRect.right;
    if (spaceRight >= tooltipRect.width - buttonRect.width) {
      left = buttonRect.left - (buttonRect.width / 2);
      tooltip.classList.add('arrow-left');
    } else {
      left = buttonRect.right - tooltipRect.width;
      tooltip.classList.add('arrow-right');
    }

    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  scheduleRemove() {
    this.cancelRemove();
    this.removeTimer = setTimeout(() => {
        this.removeTooltip();
    }, 100);
  }

  cancelRemove() {
    clearTimeout(this.removeTimer);
  }

  removeTooltip() {
    this.cancelRemove();
    this.unbindScrollContainer();

    if (this.tooltip) {
      this.tooltip.remove();
    }

    this.tooltip = null;
    this.currentButton = null;
  }
}

// Tooltip / TooltipMember
class TooltipMember {
  constructor() {
    this.tooltip = null;
    this.target = null;

    this.bindEvents();
  }

  createTooltip() {
    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip typeMember';
    return tooltip;
  }

  updatePosition() {
    if (!this.tooltip || !this.target) return;

    const tooltipRect = this.tooltip.getBoundingClientRect();
    const targetRect = this.target.getBoundingClientRect();
    const gap = 8;

    let left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
    let top = targetRect.bottom + gap;

    // viewport 기준
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (left + tooltipRect.width > viewportWidth - gap) {
      left = viewportWidth - tooltipRect.width - gap;
    }

    if (left < gap) {
      left = gap;
    }

    // 아래 공간 부족하면 위로
    if (top + tooltipRect.height > viewportHeight - gap) {
      top = targetRect.top - tooltipRect.height - gap;
    }

    if (top < gap) {
      top = gap;
    }

    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${top}px`;
  }

  render(members) {
    const listHtml = members
      .map(
        ({ name, status }) => `
          <li>
            <span class="assign ${status}">
              ${name}
            </span>
          </li>
        `
      )
      .join('');

    this.tooltip.innerHTML = `
      <button type="button" class="button iconOnly buttonClose size8">툴팁 닫기</button>
      <ul class="memberSimpleList">
        ${listHtml}
      </ul>
    `;
  }

  show(target, members) {
    // 기존 툴팁 제거
    this.hide();
    this.target = target;

    // 생성 후 body에 추가
    this.tooltip = this.createTooltip();
    document.body.appendChild(this.tooltip);

    this.render(members);
    this.tooltip.classList.add('isActive');

    this.updatePosition();

    const tooltipRect = this.tooltip.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const gap = 8;

    let left = window.scrollX + targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;

    let top = window.scrollY + targetRect.bottom + gap;

    const viewportLeft = window.scrollX;
    const viewportRight = window.scrollX + window.innerWidth;
    const viewportTop = window.scrollY;
    const viewportBottom = window.scrollY + window.innerHeight;

    if (left + tooltipRect.width > viewportRight - gap) {
      left = viewportRight - tooltipRect.width - gap;
    }

    if (left < viewportLeft + gap) {
      left = viewportLeft + gap;
    }

    if (top + tooltipRect.height > viewportBottom - gap) {
      top = window.scrollY + targetRect.top - tooltipRect.height - gap;
    }

    if (top < viewportTop + gap) {
      top = viewportTop + gap;
    }

    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${top}px`;
  }

  hide() {
    if (!this.tooltip) return;

    this.tooltip.remove();
    this.tooltip = null;
  }

  bindEvents() {
    document.addEventListener('click', e => {
      const cell = e.target.closest('[data-members]');

      // 닫기 버튼
      if (e.target.closest('.buttonClose')) {
        this.hide();
        return;
      }

      // 툴팁 열기
      if (cell) {
        const members = JSON.parse(cell.dataset.members || '[]');
        this.show(cell, members);
        return;
      }

      // 툴팁 내부 클릭
      if (this.tooltip && this.tooltip.contains(e.target)) {
        return;
      }

      // 바깥 클릭
      this.hide();
    });

    window.addEventListener('scroll', () => {
      this.updatePosition();
    }, true);   // true를 권장

    window.addEventListener('resize', () => {
      this.updatePosition();
    });

    // mouse event : over/out
    /*
    document.addEventListener('mouseover', e => {
      const cell = e.target.closest('[data-members]');
      if (!cell) return;
      const members = JSON.parse(cell.dataset.members || '[]');
      this.show(cell, members);
    });

    document.addEventListener('mouseout', e => {
      const cell = e.target.closest('[data-members]');
      if (!cell) return;
      this.hide();
    });
    */
  }
}

// TableScroller
class TableScroller {
  constructor(options = {}) {
    this.className = options.className || 'tablesScrollX';
    this.sliders = document.querySelectorAll(`.${this.className}`);

    if (!this.sliders.length) {
      console.warn(`.${this.className} elements not found.`);
      return;
    }

    this.init();
  }

  init() {
    this.sliders.forEach((slider) => {
      let isDown = false;
      let startX = 0;
      let scrollLeft = 0;

      slider.addEventListener('mousedown', (e) => {
        isDown = true;
        startX = e.pageX - slider.offsetLeft;
        scrollLeft = slider.scrollLeft;
      });

      slider.addEventListener('mouseup', () => {
        isDown = false;
      });

      slider.addEventListener('mouseleave', () => {
        isDown = false;
      });

      slider.addEventListener('mousemove', (e) => {
        if (!isDown) return;

        e.preventDefault();

        const x = e.pageX - slider.offsetLeft;
        const walk = (x - startX) * 1.5;

        slider.scrollLeft = scrollLeft - walk;
      });
    });
  }

}

// switch toggle
const initCheckToggleItems = () => {
  const getDefaultDisplay = (el) => {
    return el.dataset.display || 'table-cell';
  };

  const applyToggle = (checkbox) => {
    const targetName = checkbox.dataset.checkToggleItemButton;
    const isChecked = checkbox.checked;

    const cells = document.querySelectorAll( `[data-check-toggle-item-target="${targetName}"]` );
    const cols = document.querySelectorAll( `col[data-check-toggle-item-target="${targetName}"]` );

    cells.forEach((el) => {
      const toggleColspan = el.dataset.toggleColspan;

      // CASE 1: colspan 제어 (0 제외)
      if (toggleColspan !== undefined && toggleColspan !== '0') {
        if (!el.dataset.originalColspan) {
          el.dataset.originalColspan = el.getAttribute('colspan') || '1';
        }

        el.setAttribute( 'colspan', isChecked ? toggleColspan : el.dataset.originalColspan );

        return;
      }

      // CASE 2: display toggle 전용 (toggle-colspan=0)
      if (toggleColspan === '0') {
        el.style.display = isChecked ? getDefaultDisplay(el) : 'none';

        return;
      }

      // CASE 3: 일반 cell
      el.style.display = isChecked ? getDefaultDisplay(el)  : 'none';
    });

    // colgroup 동기화 (핵심)
    cols.forEach((col) => {
      col.style.display = isChecked ? '' : 'none';
    });
  };

  document.querySelectorAll('[data-check-toggle-item-button]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      applyToggle(checkbox);
    });

    applyToggle(checkbox); // 초기 상태 반영
  });
};

// form / Dropdown
class Dropdown {
  constructor(element) {
    this.dropdown = element;
    this.button = this.dropdown.querySelector('.dropdownButton');
    this.menu = this.dropdown.querySelector('.dropdownMenu');
    this.isOpen = false;
    this.events = {};
    this.init();
  }

  // Init
  init() {
    if(!this.dropdown.classList.contains('borderNone')){
      this.syncButtonWidth();
    }
    this.syncSelected();
    this.observeMenu();
    this.bindEvents();
  }

  // Initial Selected
  syncSelected(){
    this.button.dataset.placeholder = this.button.textContent.trim();
    const selected = this.dropdown.querySelector('.menuButton.isSelected');

    if(selected){
      this.setButtonText(selected.textContent.trim());
      this.button.classList.add('isActive');
    }else{
      this.button.classList.add('placeholder');
    }
  }

  // Width Sync
  // syncButtonWidth() {
  //   const menuInner = this.dropdown.querySelector('.dropdownMenuInner > .menuItem:first-child');
  //   if(menuInner){
  //     this.button.style.minWidth = `${menuInner.scrollWidth}px`;
  //   }
  // }

  // Width Sync
  // syncButtonWidth() {
  //   const menuButtons = this.dropdown.querySelectorAll('.menuButton');

  //   if(!menuButtons.length) return;

  //   const maxWidth = Math.max(
  //     ...[...menuButtons].map(item => {
  //       const style = getComputedStyle(item);
  //       const canvas = document.createElement('canvas');
  //       const context = canvas.getContext('2d');

  //       context.font = style.font;

  //       const text = this.getMenuButtonText(item);
  //       const textWidth = context.measureText(text).width;
  //       const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);

  //       return textWidth + padding;
  //     })
  //   );

  //   this.button.style.minWidth = `${maxWidth}px`;
  // }

  // Width Sync
  syncButtonWidth() {
    const menuButtons = this.dropdown.querySelectorAll('.menuButton');

    if(!menuButtons.length) return;

    const maxOptionWidth = Math.max(
      ...[...menuButtons].map(item => {
        const style = getComputedStyle(item);
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        context.font = style.font;

        const text = this.getMenuButtonText(item);
        const textWidth = context.measureText(text).width;
        const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);

        return textWidth + padding;
      })
    );

    // Dropdown Button 초기 너비
    const buttonWidth = this.button.getBoundingClientRect().width;

    // 옵션 최대 너비와 버튼 초기 너비 중 큰 값 적용
    const minWidth = Math.max(maxOptionWidth, buttonWidth);

    this.button.style.minWidth = `${minWidth}px`;
    // this.dropdown.style.minWidth = `${minWidth}px`;
  }

  // Event Binding
  bindEvents() {
    /*
    Button Toggle
    */
    this.button.addEventListener('click', e => {
      e.stopPropagation();
      Dropdown.closeAll(this);
      this.toggle();
    });

    // Menu Select
    this.dropdown.addEventListener('click', e => {
      const menuButton = e.target.closest('.menuButton');
      if(!menuButton) return;

      if(menuButton === this.button) return;

      this.select(menuButton);
    });
  }

  select(
    menuButton,
    options = {}
  ){
    const {
      silent = false,
      unselect = false
    } = options;

    // 선택 해제
    if(unselect){
      this.dropdown.querySelectorAll('.menuButton').forEach(item => {
        item.classList.remove('isSelected');
      });

      this.button.classList.add('placeholder');
      this.button.classList.remove('isActive');

      const placeholder = this.button.dataset.placeholder;
      if(placeholder){
        this.setButtonText(placeholder);
      }

      if(!silent){
        this.emit('change', {
          dropdown: this.dropdown,
          button: null,
          value: null,
          text: null
        });
      }
      this.close();

      return;
    }

    // const selectedText = menuButton.textContent.trim();
    const selectedText = this.getMenuButtonText(menuButton);

    this.button.classList.remove('placeholder');
    this.button.classList.add('isActive');
    this.setButtonText(selectedText);
    this.dropdown.querySelectorAll('.menuButton').forEach(item => {
      item.classList.remove('isSelected');
    });

    menuButton.classList.add('isSelected');

    if(!silent){
      this.emit('change', {
        dropdown: this.dropdown,
        button: menuButton,
        value: menuButton.dataset.anchorTarget ?? menuButton.dataset.value ?? null,
        text: selectedText
      });
    }

    this.close();
  }

  getMenuButtonText(menuButton) {
    const option = menuButton.querySelector('[data-option]');

    return option ? option.textContent.trim() : menuButton.textContent.trim();
  }

  // Button Text
  setButtonText(text){
    // 신규 구조 지원
    // <span class="dropdownLabel">
    const label = this.button.querySelector('.dropdownLabel');
    if(label){
      label.textContent = text;

      return;
    }

    // 기존 구조 지원
    // <button>텍스트</button>
    const textNode =
      [...this.button.childNodes]
        .find(
          node => node.nodeType === Node.TEXT_NODE
        );

    if(textNode){
      textNode.nodeValue = text;
    }
  }

  // Mutation Observer
  observeMenu(){
    const menu = this.dropdown.querySelector('.dropdownMenuInner');

    if(!menu) return;

    this.observer = new MutationObserver(() => {
      if(!this.dropdown.classList.contains('borderNone')){
        this.syncButtonWidth();
      }

      if(!menu.querySelector('.menuButton.isSelected')){
        this.button.classList.add('placeholder');

        if(this.button.dataset.placeholder){
          this.setButtonText(this.button.dataset.placeholder);
        }
      }
    });

    this.observer.observe(menu,{
      childList:true,
      subtree:true
    });

    // 선택은 취소하지만 placeholder 값은 선택된 값으로 유지하고 싶은 경우
    // this.syncSelected();
  }

  // Open / Close
  toggle(){
    this.isOpen ? this.close() : this.open();
  }

  open(){
    this.isOpen = true;
    this.dropdown.classList.add('isOpen');
  }

  close(){
    this.isOpen = false;
    this.dropdown.classList.remove('isOpen');
  }

  // Event System
  on(
    eventName,
    callback
  ){
    if(!this.events[eventName]){
      this.events[eventName] = [];
    }
    this.events[eventName].push(callback);
  }

  off(
    eventName,
    callback
  ){
    if(!this.events[eventName]) return;
    this.events[eventName] = this.events[eventName].filter(fn => fn !== callback);
  }

  emit(
    eventName,
    payload = {}
  ){
    if(!this.events[eventName]) return;
    this.events[eventName].forEach(callback => {callback(payload);});
  }

  destroy(){
    this.observer?.disconnect();
  }

  // Static
  static closeAll(currentInstance = null){
    Dropdown.instances.forEach(instance => {
      if(instance !== currentInstance){
        instance.close();
      }
    });
  }

  static initAll(selector = '.dropdown'){
    const elements = document.querySelectorAll(selector);
    Dropdown.instances = [];
    
    elements.forEach(element => {
      const instance = new Dropdown(element);
      Dropdown.instances.push(instance);
    });

    //Resize
    window.addEventListener('resize', () => {
      Dropdown.instances.forEach(instance => {
        instance.syncButtonWidth();
      });
    });

    // Outside Click
    document.addEventListener('click', e => {
      Dropdown.instances.forEach(instance => {
        if(!instance.dropdown.contains(e.target)){
          instance.close();
        }
      });
    });

    // ESC
    document.addEventListener('keydown', e => {
      if(e.key === 'Escape'){
        Dropdown.closeAll();
      }
    });
  }

  static getInstance(element){
    if(!Dropdown.instances) return null;

    return Dropdown.instances.find(instance => instance.dropdown === element) ?? null;
  }
}

// Dropdown / DropdownAnchorPlugin
class DropdownAnchorPlugin {
  constructor(options = {}) {
    this.selector = options.selector ?? '[data-anchor-dropdown]';
    this.anchorSelector = options.anchorSelector ?? '[data-anchor]';
    this.menuSelector = options.menuSelector ?? '.menuButton';
    this.offset = options.offset ?? 0;
    this.activeOffset = options.activeOffset ?? this.offset;
    this.duration = options.duration ?? 400;
    this.instances = [];
    this.scrollTicking = false;
    this.events = {};
    this.init();
  }

  /*
  ====================================
  Init
  ====================================
  */
  init(){
    const elements=document.querySelectorAll(this.selector);
    elements.forEach(element=>{
      const instance=this.createInstance(element);
      if(instance){
        this.instances.push(instance);
      }
    });

    this.bindScroll();
    this.bindResize();

    document.addEventListener('layoutChanged',(event)=>{
      const target=event.detail?.target;
      if(target){
        const instance=this.instances.find(instance=>{
          return target.contains(instance.element);
        });

        if(instance){
          this.syncLayout(instance);
        }

        return;
      }

      this.refresh();
    });

    this.instances.forEach(instance=>{
      this.syncLayout(instance);
    });
  }

  /*
  ====================================
  Instance
  ====================================
  */
  createInstance(element){
    const dropdown = Dropdown.getInstance(element);
    if(!dropdown) return null;

    const sections = this.createSections(element);
    const instance = {
      element,
      dropdown,
      sections,
      scrollContainer: element.closest('[data-anchor-scroll]'),
      sticky: false,
      placeholder: null,
      originalTop: element.offsetTop
    };

    instance.originalTop = instance.element.offsetTop;

    /*
    Dropdown 선택 이벤트
    */
    dropdown.on('change', payload => {this.handleChange(payload);});

    return instance;
  }

  /*
  ====================================
  Section Mapping
  ====================================
  */
  createSections(element){
    const buttons = element.querySelectorAll(this.menuSelector);

    const scope=
      element.closest('[data-anchor-scope]') ||
      element.closest('.tabContent') ||
      document;

    return [...buttons].map(button=>{
      const target=button.dataset.anchorTarget;
      if(!target) return null;

      const section=scope.querySelector(`[data-anchor="${target}"]`);
      if(!section) return null;

      return {
        button,
        section,
        id:target,
        top:section.offsetTop
      };
    }).filter(Boolean);
  }

  /*
  ====================================
  Dropdown Change
  ====================================
  */
  handleChange(payload){
    if(!payload.value) return;

    const instance = this.instances.find(instance => {
      return instance.sections.some(section=>section.id === payload.value);
    });

    if(!instance) return;

    this.scrollTo(payload.value, instance);
  }

  /*
  ====================================
  Smooth Scroll
  ====================================
  */
  scrollTo(id, instance){
    const target = document.querySelector(`[data-anchor="${id}"]`);
    if(!target) return;

    // const instance=this.instances.find(item=>item.sections.some(section=>section.id === id));
    if(!instance) return;

    const container = instance.scrollContainer;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();

    const start = container.scrollTop;
    // const end = target.offsetTop - this.offset;
    // const end = container.scrollTop + target.getBoundingClientRect().top - container.getBoundingClientRect().top - this.offset;
    // const end = target.getBoundingClientRect().top - this.offset;
    // const end = container.scrollTop + targetRect.top - containerRect.top - this.offset;
    // const end = target.offsetTop - this.offset;
    const end = target.offsetTop - container.offsetTop - this.activeOffset;
    const distance = end - start;

    let startTime = null;

    const animate=currentTime=>{
      if(!startTime) startTime=currentTime;

      const progress=Math.min((currentTime-startTime) / this.duration,1);

      container.scrollTop=start+distance*this.ease(progress);

      if(progress < 1){
        requestAnimationFrame(animate);
      } else {
        const instance=this.instances.find(item=>item.scrollContainer === container);
        if(instance){
          this.updateActive(instance);
        }
      }
    };

    requestAnimationFrame(animate);

    // console.log({
    //   offsetTop:target.offsetTop,
    //   rectTop:target.getBoundingClientRect().top,
    //   scrollTop:container.scrollTop,
    //   containerTop:container.getBoundingClientRect().top
    // });

    // console.log({
    //   id,
    //   scrollTop:container.scrollTop,
    //   targetTop:target.getBoundingClientRect().top,
    //   containerTop:container.getBoundingClientRect().top,
    //   offset:this.offset
    // });
  }

  ease(t){
    return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  /*
  ====================================
  Scroll
  ====================================
  */
  bindScroll(){
    const containers=[...new Set(this.instances.map(item=>item.scrollContainer).filter(Boolean))];

    containers.forEach(container=>{
      container.addEventListener('scroll',() => {
        if(this.scrollTicking) return;

        this.scrollTicking=true;
        requestAnimationFrame(() => {
          this.instances
            .filter(item=>item.scrollContainer===container)
            .forEach(instance=>{
              this.updateSticky(instance);
              this.updateActive(instance);
            });

          this.scrollTicking=false;
        });
      });
    });
  }

  /*
  ====================================
  Sticky
  ====================================
  */
  updateSticky(instance){
    const element = instance.element;
    const current = instance.scrollContainer.scrollTop;
    if(current > instance.originalTop){
      if(!instance.sticky){
        const placeholder = document.createElement('div');
        // placeholder.style.height = `${element.offsetHeight}px`;
        // element.parentNode.insertBefore(
        //   placeholder,
        //   element
        // );
        element.parentNode.appendChild(
          placeholder,
          element
        );
        instance.placeholder = placeholder;
        // element.classList.add('isSticky');
        element.closest('[data-anchor-fixed]').classList.add('isSticky');
        instance.sticky = true;
      }
    } else {
      if(instance.sticky){
        instance.placeholder?.remove();
        // element.classList.remove('isSticky');
        element.closest('[data-anchor-fixed]').classList.remove('isSticky');
        instance.placeholder = null;
        instance.sticky = false;
      }
    }
  }

  /*
  ====================================
  Scroll Spy
  ====================================
  */
  updateActive(instance){
    const position = instance.scrollContainer.scrollTop + this.offset + this.activeOffset;
    let current = null;

    instance.sections.forEach(item=>{
      // if(item.section.offsetTop <= position){
      //   current = item;
      // }
      if(item.top <= position){
        current = item;
      }
    });

    if(!current) return;

    const selected = instance.dropdown.dropdown.querySelector('.isSelected');
    if(selected === current.button) return;

    // Scroll Spy에서는 change 이벤트 발생 X
    instance.dropdown.select(current.button,{
      silent : true
    });

    this.emit('active',{
      ...current
    });
  }

  /*
  ====================================
  Resize
  ====================================
  */
  // bindResize(){
  //   window.addEventListener('resize', () => {
  //     this.instances.forEach(instance => {
  //       instance.originalTop = instance.element.offsetTop + instance.scrollContainer.scrollTop;
  //       instance.sections.forEach(item=>{
  //         item.top = item.section.offsetTop;
  //       });
  //     });
  //   });
  // }

  bindResize(){
    window.addEventListener('resize',() => {
      this.refresh();
    });
  }

  refresh(){
    this.instances.forEach(instance=>{
      this.syncLayout(instance);
    });

    return this;
  }

  syncLayout(instance){
    if(instance.element.offsetParent === null){
      return;
    }

    instance.sections=this.createSections(instance.element);
    instance.originalTop=instance.element.offsetTop;

    instance.sections.forEach(item=>{
      item.top=item.section.offsetTop;
    });

    this.updateSticky(instance);
    this.updateActive(instance);
  }

  /*
  ====================================
  Event
  ====================================
  */
  on(
    event,
    callback
  ){
    if(!this.events[event]){
      this.events[event] = [];
    }
    this.events[event].push(callback);
  }

  emit(
    event,
    payload={}
  ){
    if(!this.events[event]) return;

    this.events[event].forEach(callback => {
      callback(payload);
    });
  }

  /*
  ====================================
  Destroy
  ====================================
  */
  destroy(){
    this.instances.forEach(instance => {
      // instance.element.classList.remove('isSticky');
      instance.element.closest('[data-anchor-fixed]').classList.remove('isSticky');
      instance.placeholder?.remove();
    });
    this.instances = [];
  }
}

// DragScroll
class DragScroll {
  static selector = '[data-drag-scroll]';
  static instances = new WeakMap();
  static active = null;
  static initialized = false;

  static init(selector = DragScroll.selector) {
    if (!DragScroll.initialized) {
      window.addEventListener('pointermove', DragScroll.handlePointerMove);
      window.addEventListener('pointerup', DragScroll.handlePointerUp);
      window.addEventListener('pointercancel', DragScroll.handlePointerUp);
      DragScroll.initialized = true;
    }

    document.querySelectorAll(selector).forEach(el => {
      if (!DragScroll.instances.has(el)) {
        DragScroll.instances.set(el, new DragScroll(el));
      }
    });
  }

  static handlePointerMove = e => {
    DragScroll.active?.onPointerMove(e);
  };

  static handlePointerUp = e => {
    DragScroll.active?.onPointerUp(e);
  };

  constructor(el) {
    this.el = el;

    this.pointerId = null;
    this.isPointerDown = false;
    this.isDragging = false;

    this.dragThreshold = 6;

    this.startX = 0;
    this.startY = 0;
    this.scrollLeft = 0;
    this.scrollTop = 0;

    this.onPointerDownHandler = this.onPointerDown.bind(this);
    this.el.addEventListener('pointerdown', this.onPointerDownHandler);
  }

  destroy() {
    this.el.removeEventListener('pointerdown', this.onPointerDownHandler);
    DragScroll.instances.delete(this.el);

    if (DragScroll.active === this) {
        DragScroll.active = null;
    }
  }

  onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    DragScroll.active = this;

    this.pointerId = e.pointerId;
    this.isPointerDown = true;
    this.isDragging = false;

    this.startX = e.clientX;
    this.startY = e.clientY;
    this.scrollLeft = this.el.scrollLeft;
    this.scrollTop = this.el.scrollTop;

    this.el.style.userSelect = 'none';
  }

  onPointerMove(e) {
    if (!this.isPointerDown) return;
    if (e.pointerId !== this.pointerId) return;

    const dx = e.clientX - this.startX;
    const dy = e.clientY - this.startY;

    if (!this.isDragging) {
      if (Math.abs(dx) < this.dragThreshold && Math.abs(dy) < this.dragThreshold) return;

      this.isDragging = true;
      this.el.classList.add('is-dragging');
      this.el.setPointerCapture(this.pointerId);
    }

    this.el.scrollLeft = this.scrollLeft - dx;
    this.el.scrollTop = this.scrollTop - dy;
  }

  onPointerUp(e) {
    if (e.pointerId !== this.pointerId) return;

    this.isPointerDown = false;

    if (this.isDragging) {
      this.isDragging = false;
      this.el.classList.remove('is-dragging');

      if (this.el.hasPointerCapture(this.pointerId)) {
        this.el.releasePointerCapture(this.pointerId);
      }
    }

    this.el.style.userSelect = '';
    this.pointerId = null;

    if (DragScroll.active === this) {
      DragScroll.active = null;
    }
  }
}

// DragDrop
class DragDrop {
  constructor(options = {}) {
    /*
    ==========================
    Options
    ==========================
    */
    this.dragSelector = options.dragSelector ?? '[data-dragTarget]';
    this.dropSelector = options.dropSelector ?? '[data-dropTarget]';
    this.containerSelector = options.containerSelector ?? '[data-dropContainer]';
    this.handleSelector =  options.handleSelector ?? '[data-dragButton]';
    this.deleteSelector = options.deleteSelector ?? '[data-dragDeleteButton]';

    /*
    ==========================
    State
    ==========================
    */
    this.dragItem = null;
    this.placeholder = null;
    this.events = {};
    this.init();
  }

  /*
  ==========================
  Init
  ==========================
  */
  init() {
    this.createPlaceholder();
    this.bindHandle();
    this.bindDrag();
    this.bindDrop();
    this.bindDelete();
  }

  /*
  ==========================
  Event System
  ==========================
  */


  on(eventName, callback) {
    if (!this.events[eventName]) {
        this.events[eventName] = [];
    }
    this.events[eventName].push(callback);
  }

  off(eventName, callback) {
    if (!this.events[eventName]) return;
    this.events[eventName] = this.events[eventName].filter(fn => fn !== callback);
  }

  emit(eventName, payload = {}) {
    if (!this.events[eventName]) return;
    this.events[eventName].forEach(callback => {
      callback(payload);
    });
  }

  /*
  ==========================
  Placeholder
  ==========================
  */
  createPlaceholder() {
    this.placeholder = document.createElement('div');
    this.placeholder.className = 'drag-placeholder';
  }

  /*
  ==========================
  Drag Handle
  ==========================
  */
  bindHandle() {
    document.addEventListener(
      'mousedown',
      e => {
        const handle =  e.target.closest( this.handleSelector );
          if (!handle) return;

          const item = handle.closest( this.dragSelector );
          if (!item) return;

          item.draggable = true;
        }
    );

    document.addEventListener(
      'mouseup',
      () => {
        document.querySelectorAll(this.dragSelector).forEach(item => {
          item.draggable = false;
        });
      }
    );
  }

  /*
  ==========================
  Drag Start / End
  ==========================
  */
  bindDrag() {
    document.addEventListener(
      'dragstart',
      e => {
        const item = e.target.closest( this.dragSelector );
        if (!item) return;

        this.dragItem = item;
        setTimeout(() => {
            item.classList.add('dragging');
        });

        this.emit(
            'dragStart',
            {
                dragItem:item
            }
        );
      }
    );

    document.addEventListener(
      'dragend',
      () => {
        if (!this.dragItem) return;

        this.dragItem.classList.remove('dragging');
        if(this.placeholder.parentElement){
          this.placeholder.remove();
        }

        this.emit(
          'dragEnd',
          {
            dragItem:this.dragItem
          }
        );

        this.dragItem = null;
      }
    );
  }

  /*
  ==========================
  Drop
  ==========================
  */
  bindDrop() {
    document.addEventListener(
      'dragover',
      e => {
        const dropTarget = e.target.closest(this.dropSelector);
        const dropContainer = dropTarget?.closest(this.containerSelector);
        const dragTarget = e.target.closest(this.dragSelector);
        if (!dropTarget && !dragTarget) return;

        e.preventDefault();

        /*
        Sort 처리
        */
        if (
            this.dragItem &&
            dragTarget &&
            this.dragItem !== dragTarget
        ) {
            const parent = dragTarget.parentElement;

            if (parent.matches(this.dropSelector)) {
              const rect = dragTarget.getBoundingClientRect();
              const next = (e.clientY - rect.top) <(rect.height / 2);

              parent.insertBefore(
                this.placeholder,
                next ? dragTarget : dragTarget.nextSibling
              );
            }
        }

        /*
        Drop Area Highlight
        */
        if(dropTarget){
          dropTarget.classList.add('drag-over');
        }
      }
    );

    document.addEventListener(
      'dragleave',
      e => {
        const dropTarget = e.target.closest(this.dropSelector);
        
        if(dropTarget){
          dropTarget.classList.remove('drag-over');
        }
      }
    );

    document.addEventListener(
      'drop',
      e => {
        let isSort = false;

        const dropTarget = e.target.closest(this.dropSelector);
        const dropContainer = dropTarget?.closest(this.containerSelector);

        if (!dropTarget) return;

        e.preventDefault();

        dropTarget.classList.remove('drag-over');
        if(!this.dragItem) return;

        /*
        DropArea 추가
        */
        if(!this.dragItem.parentElement.matches(this.dropSelector)){
            dropTarget.appendChild(this.dragItem);
        } else {
          /*
          Sort 완료
          */
          isSort = true;

          if(this.placeholder.parentElement){
            this.placeholder
              .parentElement
              .insertBefore(
                this.dragItem,
                this.placeholder
              );
          }

          const container = this.dragItem.closest(this.containerSelector);

          this.emit(
              'sort',
              {
                item: this.dragItem,
                group: container?.dataset.group ?? null
              }
          );
        }

        if(!isSort){
          this.emit(
            'drop',
            {
              dragItem:this.dragItem,
              dropTarget,
              dropContainer,
              group: dropContainer?.dataset.group ?? null,
              count: this.getItemCount(dropTarget)
            }
          );
        }
      }
    );
  }

  /*
  ==========================
  Delete
  ==========================
  */
  bindDelete(){
    document.addEventListener(
      'click',
      e => {
        const button = e.target.closest(this.deleteSelector);
        if(!button) return;

        const item = button.closest(this.dragSelector);
        if(!item) return;

        const dropTarget = item.closest(this.dropSelector);
        const dropContainer = dropTarget?.closest(this.containerSelector);

        item.remove();
        this.emit(
          'delete',
          {
            item,
            dropTarget,
            dropContainer,
            group: dropContainer?.dataset.group ?? null,
            count: dropTarget ? this.getItemCount(dropTarget) : 0
          }
        );
      }
    );
  }

  getItemCount(dropTarget) {
    if(!dropTarget) return 0;

    return dropTarget.querySelectorAll(this.dragSelector).length;
  }
}

// DragDropManager
class DragDropManager {
  constructor(options = {}) {
    this.options = {
      root: options.root || document,
      autoScroll: options.autoScroll !== false,
      scrollEdge: options.scrollEdge || 80,
      scrollSpeed: options.scrollSpeed || 15,
      scrollContainer: options.scrollContainer || document.querySelector('.bodyPanel'),
      animation: options.animation !== false,
      animationDuration: options.animationDuration || 200,
      returnButton: options.returnButton !== false,
      // returnButtonText: options.returnButtonText || '리스트로 이동',
      returnButtonText: options.returnButtonText ?? '리스트로 이동',
      canDrop: options.canDrop || null,
      onDragStart: options.onDragStart || null,
      onDragMove: options.onDragMove || null,
      onDrop: options.onDrop || null,
      onDelete: options.onDelete || null,
      onReturn: options.onReturn || null,
      onChange: options.onChange || null
    };

    this.root = this.options.root;
    this.dragItems = [];
    this.dropAreas = [];
    this.areaMap = new Map();
    this.dragState = null;

    // item : origin 정보
    this.originMap = new WeakMap();
    this.state = {
      items: []
    };
    this.pointer = {
      x: 0,
      y: 0
    };

    this.boundMove = this.dragMove.bind(this);
    this.boundEnd = this.dragEnd.bind(this);
    this.boundCancel = this.dragCancel.bind(this);
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      return this;
    }

    this.cache();
    this.prepareItems();
    this.buildAreaMap();
    this.bindEvents();
    this.updateEmpty();
    this.syncState();
    this.initialized = true;

    return this;
  }

  refresh() {
    this.cache();
    this.prepareItems();
    this.buildAreaMap();
    this.syncState();
    this.updateEmpty();

    return this;
  }

  destroy() {
    document.removeEventListener('pointermove', this.boundMove);
    document.removeEventListener('pointerup', this.boundEnd);
    document.removeEventListener('pointercancel', this.boundCancel);

    this.dragState = null;
    this.initialized = false;
  }

  cache() {
    this.dragItems = [
      ...this.root.querySelectorAll('[data-ddm-item]')
    ];
    this.dropAreas = [
      ...this.root.querySelectorAll('[data-ddm-drop]')
    ];
  }

  prepareItems() {
    this.dragItems.forEach(item => {
      if (!item.dataset.ddmId) {
        item.dataset.ddmId = this.generateId();
      }
    });
  }

  buildAreaMap() {
    this.areaMap.clear();
    this.dropAreas.forEach(area => {
      this.areaMap.set(
        this.getAreaId(area),
        area
      );
    });
  }

  getAreaId(area) {
    return area.dataset.ddmDrop || 'default';
  }

  getArea(element) {
    if (!element) {
      return null;
    }

    return element.closest('[data-ddm-drop]');
  }

  syncState() {
    this.state = this.collectState();
  }

  collectState() {
    return {
      items:this.dragItems
      .filter(item => item.parentElement)
      .map(item => {
        const area = this.getArea(item.parentElement);

        return {
          id:item.dataset.ddmId,
          area:area ? this.getAreaId(area) : 'default',
          index:[
            ...item.parentElement.children
          ].indexOf(item)
        };
      })
    };
  }

  // Events
  bindEvents() {
    this.root.addEventListener(
      'pointerdown',
      this.handlePointerDown.bind(this)
    );

    this.root.addEventListener(
      'click',
      this.handleClick.bind(this)
    );
  }

  handlePointerDown(event) {
    const handle = event.target.closest('[data-ddm-handle]');
    if (!handle) {
      return;
    }

    const item = handle.closest('[data-ddm-item]');
    if (!item) {
      return;
    }

    event.preventDefault();
    this.dragStart(event, item);
  }

  handleClick(event) {
    const deleteButton = event.target.closest('[data-ddm-delete]');

    if (deleteButton) {
      this.deleteItem(
        deleteButton.closest('[data-ddm-item]')
      );
      return;
    }

    const returnButton = event.target.closest('[data-ddm-return]');
    if (returnButton) {
      this.restoreItem(
        returnButton.closest('[data-ddm-item]')
      );
    }
  }

  // Drag Start
  dragStart(event, item) {
    if (!this.originMap.has(item)) {
      this.originMap.set(
        item,
        this.createOrigin(item)
      );
    }

    this.dragState = {
      item,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      ghost: null,
      placeholder: null,
      from: this.getItemPosition(item)
    };

    item.classList.add('ddm-is-drag-start');

    document.addEventListener(
      'pointermove',
      this.boundMove
    );

    document.addEventListener(
      'pointerup',
      this.boundEnd,
      { once:true }
    );

    document.addEventListener(
      'pointercancel',
      this.boundCancel,
      { once:true }
  );

    if (this.options.onDragStart) {
      this.options.onDragStart(item);
    }
  }

  createOrigin(item) {
    const parent = item.parentElement;
    const items = [
      ...parent.children
    ];

    const index = items.indexOf(item);
    const before = items[index - 1];
    const after = items[index + 1];

    return {
      parent,
      index,
      beforeId: before ? before.dataset.ddmId : null,
      afterId: after ? after.dataset.ddmId : null
    };
  }

  // Drag Move
  dragMove(event) {
    const state = this.dragState;

    if (!state) {
      return;
    }

    this.updatePointer(event);

    if (!state.moved && this.isMovedEnough()) {
      this.startDragging();
    }

    if (!state.moved) {
      return;
    }

    this.updateGhost();
    this.updateDropTarget();
    this.updatePlaceholder();

    if (this.options.autoScroll) {
      this.updateAutoScroll();
    }


    if (this.options.onDragMove) {
      this.options.onDragMove(state.item);
    }
  }

  updatePointer(event) {
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
  }

  isMovedEnough() {
    const state = this.dragState;

    return (
      Math.abs(this.pointer.x - state.startX) + Math.abs(this.pointer.y - state.startY)) > 5;
  }

  startDragging() {
    const state = this.dragState;
    const item = state.item;

    state.moved = true;
    item.classList.remove('ddm-is-drag-start');
    item.classList.add('ddm-is-dragging');
    state.placeholder = this.createPlaceholder(item);
    item.parentElement.insertBefore(
      state.placeholder,
      item
    );

    state.ghost = this.createGhost(item);
    // item.style.visibility = 'hidden';
    // !item.classList.contains('ddm-ghost') && (item.style.visibility = 'hidden');
    !item.classList.contains('ddm-ghost') && (
      item.style.visibility = 'hidden',
      item.style.display = 'none'
    );
  }

  // Animation
  animateItems(items) {
    if (!this.options.animation) {
      return;
    }

    items.forEach(item => {
      item.style.transitionDuration = `${this.options.animationDuration}ms`;
      item.classList.add('ddm-is-moving');
    });

    requestAnimationFrame(() => {
      items.forEach(item => {
        item.classList.remove('ddm-is-moving');
      });
    });
  }

  // Drop Target
  updateDropTarget() {
    this.clearDropHover();

    const area = this.getDropArea();
    if (area) {
      area.classList.add('ddm-is-over');
    }
  }

  updatePlaceholder() {
    const state = this.dragState;
    const area = this.getDropArea();

    if (
        !state ||
        !area ||
        !state.placeholder
    ) {
        // this.removePlaceholder();
        return;
    }

    if (!this.validateDrop(state.item, area)) {
        this.removePlaceholder();
        return;
    }

    const list = area.querySelector('[data-ddm-list]') || area;
    const items = [
      ...list.querySelectorAll('[data-ddm-item]')
    ].filter(item => item !== state.item);

    const movingItems = [
      ...items
    ];

    let inserted = false;

    items.forEach(item => {
      if (inserted) {
        return;
      }

      const rect = item.getBoundingClientRect();

      if (this.pointer.y < rect.top + rect.height / 2) {
        this.animateItems(movingItems);
        list.insertBefore(
          state.placeholder,
          item
        );

        inserted = true;
      }
    });

    if (!inserted) {
      this.animateItems(movingItems);

      if (
        state.placeholder &&
        state.placeholder.nodeType === Node.ELEMENT_NODE
      ) {
        list.appendChild(
          state.placeholder
        );
      }
    }
  }

  getDropArea() {
    return this.dropAreas.find(area => {
      const rect = area.getBoundingClientRect();

      return (
        this.pointer.x >= rect.left &&
        this.pointer.x <= rect.right &&
        this.pointer.y >= rect.top &&
        this.pointer.y <= rect.bottom
      );
    }) || null;
  }

  validateDrop(item, area) {
    if (!this.options.canDrop) {
      return true;
    }

    return this.options.canDrop(
      item,
      area
    );
  }

  clearDropHover() {
    this.dropAreas.forEach(area => {
      area.classList.remove('ddm-is-over');
    });
  }

  // Drag End
  dragEnd() {
    const state = this.dragState;

    if (!state) {
      return;
    }

    // console.log('End', {
    //   moved:state.moved,
    //   area:this.getDropArea(),
    //   placeholder:state.placeholder,
    //   aaa: state.moved
    // });

    const item = state.item;
    const area = this.getDropArea();

    if (
      state.moved &&
      area &&
      state.placeholder &&
      this.validateDrop(item, area)
    ) {
      this.processDrop(item);
    } else {
      this.restoreOrigin(item);
    }

    this.cleanupDrag();
    this.clearDropHover();
    this.syncState();
    this.updateEmpty();
  }

  processDrop(item) {
    const state = this.dragState;
    const placeholder = state.placeholder;

    if (
      !placeholder ||
      !placeholder.parentElement
    ) {
      return;
    }

    const from = state.from;

    this.animateItems([
      ...placeholder.parentElement.querySelectorAll(
        '[data-ddm-item]'
      )
    ]);

    placeholder.parentElement.insertBefore(
      item,
      placeholder
    );

    this.removePlaceholder();

    item.style.visibility = '';
    item.style.display = '';

    if (this.getArea(item.parentElement)) {
      this.createReturnButton(item);
    } else {
      this.removeReturnButton(item);
    }

    this.emitChange({
      type:'move',
      item,
      id:item.dataset.ddmId,
      from,
      to:this.getItemPosition(item)
    });

    if (this.options.onDrop) {
      this.options.onDrop(item);
    }
  }

  // Restore
  restoreOrigin(item) {
    const origin = this.originMap.get(item);

    if (!origin || !origin.parent) {
      return;
    }

    const parent = origin.parent;
    const afterItem = origin.afterId ? parent.querySelector(`[data-ddm-id="${origin.afterId}"]`) : null;
    const beforeItem = origin.beforeId ? parent.querySelector(`[data-ddm-id="${origin.beforeId}"]`) : null;

    if (afterItem) {
      parent.insertBefore(
        item,
        afterItem
      );
    } else if (beforeItem) {
      parent.insertBefore(
        item,
        beforeItem.nextSibling
      );
    } else {
      const children = [
        ...parent.children
      ].filter(
        child => child !== item
      );

      const target =
        children[origin.index];

      if (target) {
        parent.insertBefore(
          item,
          target
        );
      } else {
        parent.appendChild(item);
      }
    }

    this.removeReturnButton(item);
    this.emitChange({
      type:'return',
      item,
      id: item.dataset.ddmId,
      to: this.getItemPosition(item)
    });

    if (this.options.onReturn) {
      this.options.onReturn(item);
    }
  }

  restoreItem(item) {
    if (!item) {
      return;
    }
    
    const target = this.dragItems.find(current => current.dataset.ddmId === item.dataset.ddmId);
    if (!target) {
      return;
    }

    this.restoreOrigin(target);
    this.syncState();
    this.updateEmpty();
  }

  canDrop(item, area) {
    if (!this.events.canDrop) {
      return true;
    }

    return this.events.canDrop(
      item,
      area
    );
  }

  // Return Button
  createReturnButton(item) {
    // 옵션이 꺼져있으면 생성하지 않음
    if (!this.options.returnButton) {
      return;
    }

    if (item.querySelector('[data-ddm-return]')) {
      return;
    }

    const button = document.createElement('button');

    button.type = 'button';
    button.dataset.ddmReturn = '';
    button.textContent = this.options.returnButtonText;

    item.appendChild(button);
  }

  removeReturnButton(item) {
    const button = item.querySelector('[data-ddm-return]');

    if (button) {
      button.remove();
    }
  }

  // Delete
  deleteItem(item) {
    if (!item) {
      return;
    }

    this.originMap.delete(item);
    item.remove();

    this.dragItems = this.dragItems.filter(target => target !== item);
    this.syncState();
    this.updateEmpty();
    this.emitChange({
      type:'delete',
      item,
      id:item.dataset.ddmId,
      to:null
    });

    if (this.options.onDelete) {
      this.options.onDelete(item);
    }
  }

  // Data API
  getData() {
    return structuredClone(
      this.state
    );
  }

  getItemData(id) {
    const item = this.root.querySelector(`[data-ddm-id="${id}"]`);
    if (!item) {
      return null;
    }

    return {
      id:item.dataset.ddmId,
      ...this.getItemPosition(item)
    };
  }

  setData(data, options = {}) {
    if (!data || !data.items) {
      return;
    }

    const silent = options.silent === true;
    const savedMap = new Map(
      data.items.map(item => [
        item.id,
        item
      ])
    );

    this.dragItems
    .filter(item => item.parentElement)
    .forEach(item => {
      const saved = savedMap.get(item.dataset.ddmId);

      // 저장 데이터가 없는 item은 유지
      if (!saved) {
        return;
      }

      const area = this.areaMap.get(saved.area);

      if (!area) {
        return;
      }

      const list = area.querySelector('[data-ddm-list]') || area;
      const items = [
        ...list.querySelectorAll(
          '[data-ddm-item]'
        )
      ].filter(target => target !== item);

      const target = items[saved.index];
      if (target) {
        list.insertBefore(
          item,
          target
        );
      } else {
        list.appendChild(item);
      }

      if (saved.area !== 'default') {
        this.createReturnButton(item);
      } else {
        this.removeReturnButton(item);
      }
    });

    this.syncState();
    this.updateEmpty();

    if (!silent) {
      this.emitChange({
        type: 'restore',
        data: this.state
      });
    }
  }

  clear(options = {}) {
    const silent = options.silent === true;
    this.dragItems.forEach(item => {
      this.restoreOrigin(item);
    });

    this.syncState();
    this.updateEmpty();

    if (!silent) {
      this.emitChange({
        type: 'clear',
        data: this.state
      });
      }
  }

  // Cleanup
  cleanupDrag() {
    const state = this.dragState;

    if (!state) {return;}

    const item = state.item;
    item.classList.remove(
      'ddm-is-drag-start',
      'ddm-is-dragging'
    );

    item.style.visibility = '';
    item.style.display = '';
    this.removePlaceholder();

    if (state.ghost) {
      state.ghost.remove();
    }

    document.removeEventListener('pointermove', this.boundMove);
    this.dragState = null;
  }

  dragCancel() {
    const state = this.dragState;
    if (!state) {
      return;
    }

    this.restoreOrigin(state.item);
    this.cleanupDrag();
    this.clearDropHover();
    this.syncState();
    this.updateEmpty();
  }

  removePlaceholder() {
    const placeholder = this.dragState?.placeholder;

    if (placeholder && placeholder.parentElement) {
      placeholder.remove();
    }

    if (this.dragState) {
      this.dragState.placeholder = null;
    }
  }

  // Auto Scroll
  // updateAutoScroll() {
  //   if (!this.options.autoScroll) {
  //     return;
  //   }

  //   const edge = this.options.scrollEdge;
  //   const speed = this.options.scrollSpeed;
  //   const height = window.innerHeight;

  //   if (this.pointer.y < edge) {
  //     window.scrollBy(0, -speed);
  //   } else if (this.pointer.y > height - edge) {
  //     window.scrollBy(0, speed);
  //   }
  // }
  updateAutoScroll() {
    const container = this.options.scrollContainer;

    if (!container) {
      return;
    }

    const edge = this.options.scrollEdge;
    const speed = this.options.scrollSpeed;

    const rect = container.getBoundingClientRect();
    const pointerY = this.pointer.y;

    if (pointerY < rect.top + edge) {
      container.scrollTop -= speed;
    } else if (pointerY > rect.bottom - edge) {
      container.scrollTop += speed;
    }
  }

  // Empty
  updateEmpty() {
    this.dropAreas.forEach(area => {
      const list = area.querySelector('[data-ddm-list]') || area;
      const hasItem = list.querySelector('[data-ddm-item]');

      area.dataset.ddmEmpty = hasItem ? 'false' : 'true';
    });
  }

  // Event API
  emitChange(detail) {
    if (!this.options.onChange) {
      return;
    }

    this.options.onChange(detail);
  }

  // Utility
  createGhost(item) {
    const ghost = item.cloneNode(true);
    const rect = item.getBoundingClientRect();

    ghost.classList.add('ddm-ghost');

    Object.assign(
      ghost.style,
      {
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        position: 'fixed',
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        zIndex: 90,
        pointerEvents: 'none'
      }
    );
    // document.body.appendChild(ghost);
    item.after(ghost);

    return ghost;
  }

  updateGhost() {
    const ghost = this.dragState?.ghost;

    if (!ghost) {
      return;
    }

    ghost.style.left = `${this.pointer.x - 15}px`;
    ghost.style.top = `${this.pointer.y - 15}px`;
  }

  createPlaceholder(item) {
    const placeholder = document.createElement('div');

    placeholder.className = 'ddm-placeholder';
    placeholder.style.height = `${item.offsetHeight}px`;

    return placeholder;
  }

  getItemPosition(item) {
    const area = this.getArea(item.parentElement);

    return {
      area: area ? this.getAreaId(area) : 'default',
      index:[
          ...item.parentElement.children
      ].indexOf(item)
    };
  }

  generateId() {
    return `ddm-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  }
}

// form / textarea /AutoResizeTextarea
class AutoResizeTextarea {
  constructor(textarea, { minRows = 1, maxRows = 3 } = {}) {
    this.textarea = textarea;
    this.minRows = minRows;
    this.maxRows = Math.max(maxRows, minRows);

    this.lineHeight = this.getLineHeight();
    this.minHeight = this.lineHeight * this.minRows;
    this.maxHeight = this.lineHeight * this.maxRows;

    this.handleInput = this.handleInput.bind(this);

    this.init();
  }

  init() {
    this.textarea.rows = this.minRows;
    this.textarea.addEventListener('input', this.handleInput);
    this.resize();
  }

  getLineHeight() {
    const { lineHeight, fontSize } = getComputedStyle(this.textarea);

    if (lineHeight !== 'normal') return parseFloat(lineHeight);

    return parseFloat(fontSize) * 1.2;
  }

  handleInput() {
    this.resize();
  }

  resize() {
    this.textarea.style.height = 'auto';

    const nextHeight = Math.min(
      Math.max(this.textarea.scrollHeight, this.minHeight),
      this.maxHeight
    );

    this.textarea.style.height = `${nextHeight}px`;
    this.textarea.style.overflowY = this.textarea.scrollHeight > this.maxHeight ? 'auto' : 'hidden';
  }

  destroy() {
    this.textarea.removeEventListener('input', this.handleInput);
  }

  static init(selector = '[data-tarea-autoresize]', options) {
    return [...document.querySelectorAll(selector)].map(
      textarea => new AutoResizeTextarea(textarea, options)
    );
  }
}

// rotationMotionItem
class rotationMotionItem {
  constructor(element, options = {}) {
    // selector로 여러 요소를 전달한 경우
    if (typeof element === 'string') {
      const elements = document.querySelectorAll(element);

      if (!elements.length) {
        console.warn(`rotationMotionItem: "${element}" 요소를 찾을 수 없습니다.`);
        return;
      }

      // 여러 요소를 각각 독립적인 인스턴스로 생성
      if (elements.length > 1) {
        this.instances = [...elements].map(
          el => new rotationMotionItem(el, options)
        );
        return;
      }

      element = elements[0];
    }

    this.element = element;

    if (!this.element) {
      console.warn('rotationMotionItem: element를 찾을 수 없습니다.');
      return;
    }

    this.list = this.element.querySelector('ul');

    if (!this.list) {
      console.warn('rotationMotionItem: ul 요소를 찾을 수 없습니다.');
      return;
    }

    this.items = [...this.list.querySelectorAll('li')];

    if (this.items.length < 2) {
      console.warn('rotationMotionItem: li 요소가 부족합니다.');
      return;
    }

    this.options = {
      rotationTime: 10000,
      animation: true,
      animationDuration: 600,
      loop: true,
      persistFin: true,
      visibleCount: 3,
      ...options
    };

    this.visibleCount = Math.max(
      1,
      Math.min(this.options.visibleCount, this.items.length)
    );

    this.timer = null;
    this.isAnimating = false;
    this.isStarted = false;
    this.currentStartIndex = 0;
    // persistFin에서 사용할 완료 항목
    this.completedItems = new Set();
    // loop=true에서 원본 순서를 추적
    this.originalItems = [...this.items];
    this.resizeHandler = this.handleResize.bind(this);

    this.init();
  }

  init() {
    this.stop();
    this.restoreOriginalOrder();

    this.list.style.transition = 'none';
    this.list.style.transform = 'translate3d(0, 0, 0)';

    this.items.forEach(item => {
      item.style.flex = '0 0 auto';
    });

    this.updateHeight();
    this.setInitialState();

    window.addEventListener('resize', this.resizeHandler);

    if (this.items.length > this.visibleCount) {
      this.start();
    }
  }

  restoreOriginalOrder() {
    this.originalItems.forEach(item => {
      this.list.appendChild(item);
    });
    this.items = [...this.list.querySelectorAll('li')];
  }

  updateHeight() {
    const itemHeight = this.getItemHeight();
    if (!itemHeight) {
      return;
    }
    this.element.style.height = `${itemHeight * this.visibleCount}px`;
  }

  handleResize() {
    if (this.isAnimating) {
      return;
    }

    this.updateHeight();
    this.list.style.transition = 'none';

    if (this.options.loop) {
      this.list.style.transform = 'translate3d(0, 0, 0)';
    } else {
      const itemHeight = this.getItemHeight();
      this.list.style.transform = `translate3d(0, -${this.currentStartIndex * itemHeight}px, 0)`;
    }
  }

  setInitialState() {
    this.isStarted = false;
    this.currentStartIndex = 0;
    this.completedItems.clear();
    this.items.forEach((item, index) => {
      item.classList.remove('isIng', 'isWait', 'isFin');
      if (index === 0) {
        item.classList.add('isIng');
      } else {
        item.classList.add('isWait');
      }
    });
  }

  start() {
    this.stop();

    if (this.items.length <= this.visibleCount) {
      return;
    }

    this.timer = setInterval(() => {
      this.next();
    }, this.options.rotationTime);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  next() {
    if (this.isAnimating) {
      return;
    }

    if (this.items.length <= this.visibleCount) {
      return;
    }

    if (!this.isStarted) {
      this.updateVisibleState();
      this.isStarted = true;
      return;
    }

    if (this.options.loop) {
      this.nextLoop();
    } else {
      this.nextNoLoop();
    }
  }

  // loop=false
  nextNoLoop() {
    const maxStartIndex = this.items.length - this.visibleCount;

    if (this.currentStartIndex >= maxStartIndex) {
      this.finishLastView();
      return;
    }

    const nextStartIndex = this.currentStartIndex + 1;

    // 상태를 먼저 변경
    this.applyStateByIndex(nextStartIndex);

    // 상태 적용 후 로테이션
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.moveToIndex(nextStartIndex, () => {
          this.currentStartIndex = nextStartIndex;

          if (this.currentStartIndex >= maxStartIndex) {
            this.finishLastView();
          }
        });
      });
    });
  }

  // loop=true
  nextLoop() {
    const itemHeight = this.getItemHeight();
    if (!itemHeight) {
      return;
    }

    this.isAnimating = true;

    // 다음 화면의 상태를 먼저 적용
    const nextVisibleItems = this.items.slice(
      1,
      this.visibleCount + 1
    );

    nextVisibleItems.forEach((item, index) => {
      if (
        this.options.persistFin &&
        this.completedItems.has(item)
      ) {
        this.setFin(item);
        return;
      }

      if (index === 0) {
        this.setFin(item);
      } else if (index === 1) {
        this.setIng(item);
      } else {
        this.setWait(item);
      }
    });

    const nextItem = this.items[this.visibleCount];

    if (nextItem) {
      if (
        this.options.persistFin &&
        this.completedItems.has(nextItem)
      ) {
        this.setFin(nextItem);
      } else {
        this.setWait(nextItem);
      }
    }

    // 상태 적용 후 로테이션
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.list.style.transition = this.options.animation ? `transform ${this.options.animationDuration}ms cubic-bezier(0.4, 0, 0.2, 1)` : 'none';
        this.list.style.transform = `translate3d(0, -${itemHeight}px, 0)`;
        
        const duration = this.options.animation ? this.options.animationDuration : 0;
        setTimeout(() => {
          const leavingItem = this.items[0];

          this.list.style.transition = 'none';
          this.list.appendChild(leavingItem);
          this.items = [...this.list.querySelectorAll('li')];
          this.list.style.transform = 'translate3d(0, 0, 0)';
          this.list.offsetHeight;
          this.isAnimating = false;
        }, duration);
      });
    });
  }

  moveToIndex(index, callback) {
    const itemHeight = this.getItemHeight();
    if (!itemHeight) {
      return;
    }

    this.isAnimating = true;
    this.list.style.transition = this.options.animation ? `transform ${this.options.animationDuration}ms cubic-bezier(0.4, 0, 0.2, 1)` : 'none';
    this.list.style.transform = `translate3d(0, -${index * itemHeight}px, 0)`;

    const duration = this.options.animation ? this.options.animationDuration : 0;
    setTimeout(() => {
      this.list.style.transition = 'none';
      this.isAnimating = false;

      if (typeof callback === 'function') {
        callback();
      }
    }, duration);
  }

  updateVisibleState() {
    if (this.options.loop) {
      const visibleItems = this.items.slice(
        0,
        this.visibleCount
      );

      if (!visibleItems.length) {
        return;
      }

      visibleItems.forEach((item, index) => {
        if (
          this.options.persistFin &&
          this.completedItems.has(item)
        ) {
          this.setFin(item);
          return;
        }

        if (index === 0) {
          this.setFin(item);
        } else if (index === 1) {
          this.setIng(item);
        } else {
          this.setWait(item);
        }
      });

      this.items.slice(this.visibleCount).forEach(item => {
        if (
          this.options.persistFin &&
          this.completedItems.has(item)
        ) {
          this.setFin(item);
        } else if (!this.options.persistFin) {
          this.setWait(item);
        }
      });

      return;
    }

    this.applyStateByIndex(this.currentStartIndex);
  }

  applyStateByIndex(startIndex) {
    const maxStartIndex = this.items.length - this.visibleCount;
    const isLastView = startIndex >= maxStartIndex;

    // 전체 상태 초기화
    this.items.forEach(item => {
      if (
        this.options.persistFin &&
        this.completedItems.has(item)
      ) {
        this.setFin(item);
      } else {
        this.setWait(item);
      }
    });

    const visibleItems = this.items.slice(
      startIndex,
      startIndex + this.visibleCount
    );

    if (!visibleItems.length) {
      return;
    }

    // 마지막 화면
    if (isLastView) {
      visibleItems.forEach(item => {
        this.setFin(item);
      });

      return;
    }

    // 일반 화면
    visibleItems.forEach((item, index) => {
      if (
        this.options.persistFin &&
        this.completedItems.has(item)
      ) {
        this.setFin(item);
        return;
      }

      if (index === 0) {
        this.setFin(item);
      } else if (index === 1) {
        this.setIng(item);
      } else {
        this.setWait(item);
      }
    });
  }

  finishLastView() {
    const lastStartIndex = this.items.length - this.visibleCount;
    const itemHeight = this.getItemHeight();

    this.list.style.transition = 'none';
    this.list.style.transform = `translate3d(0, -${lastStartIndex * itemHeight}px, 0)`;
    this.currentStartIndex = lastStartIndex;

    const lastVisibleItems = this.items.slice(
      lastStartIndex,
      lastStartIndex + this.visibleCount
    );

    lastVisibleItems.forEach(item => {
      this.setFin(item);
    });

    this.isAnimating = false;
    this.stop();
  }

  setFin(item) {
    if (!item) {
      return;
    }

    item.classList.remove('isIng', 'isWait');
    item.classList.add('isFin');

    this.completedItems.add(item);
  }

  setIng(item) {
    if (!item) {
      return;
    }

    if (this.options.persistFin && this.completedItems.has(item)) {
      this.setFin(item);
      return;
    }

    item.classList.remove('isFin', 'isWait');
    item.classList.add('isIng');
  }

  setWait(item) {
    if (!item) {
      return;
    }

    if (this.options.persistFin && this.completedItems.has(item)) {
      this.setFin(item);
      return;
    }

    item.classList.remove('isFin', 'isIng');
    item.classList.add('isWait');
  }

  getItemHeight() {
    const item = this.items[0];

    if (!item) {
      return 0;
    }

    return item.getBoundingClientRect().height;
  }

  refresh() {
    // 여러 인스턴스인 경우 전체 refresh
    if (this.instances) {
      this.instances.forEach(instance => instance.refresh());
      return;
    }

    this.stop();
    this.restoreOriginalOrder();

    this.visibleCount = Math.max(
      1,
      Math.min(
        this.options.visibleCount,
        this.items.length
      )
    );

    this.list.style.transition = 'none';
    this.list.style.transform = 'translate3d(0, 0, 0)';
    this.isAnimating = false;
    this.isStarted = false;
    this.currentStartIndex = 0;
    this.completedItems.clear();

    this.updateHeight();
    this.setInitialState();

    if (this.items.length > this.visibleCount) {
      this.start();
    }
  }

  reset() {
    if (this.instances) {
      this.instances.forEach(instance => instance.reset());
      return;
    }

    this.refresh();
  }

  destroy() {
    if (this.instances) {
      this.instances.forEach(instance => instance.destroy());
      return;
    }

    this.stop();

    window.removeEventListener(
      'resize',
      this.resizeHandler
    );

    this.restoreOriginalOrder();
    this.list.style.transition = '';
    this.list.style.transform = '';
    this.element.style.height = '';
    this.items.forEach(item => {
      item.style.flex = '';
      item.classList.remove(
        'isIng',
        'isWait',
        'isFin'
      );
    });

    this.timer = null;
    this.isAnimating = false;
    this.isStarted = false;
    this.currentStartIndex = 0;
    this.completedItems.clear();
  }
}





//  ==================================================
// onclick

// toggleGroup
const toggleGroup = (button, groupName, displayType) => {
  const elements = document.querySelectorAll(`[data-toggleGroup="${groupName}"]`);

  if (!elements.length) return;

  const hide = getComputedStyle(elements[0]).display !== 'none';
  elements.forEach(element => {
    if (!element.dataset.originalDisplay) {
      element.dataset.originalDisplay = displayType || getComputedStyle(element).display;
    }

    element.style.display = hide ? 'none' : element.dataset.originalDisplay;
    
    element.classList.toggle('isExpand', !hide);
    element.classList.toggle('isCollapse', hide);
  });

  // 버튼 클래스 토글
  button.classList.toggle('isExpand', !hide);
  button.classList.toggle('isCollapse', hide);
};





// ==================================================
// 단순 레이아웃 참고를 위해 임시로 만든

// toggleContent
const toggleContent = type => {
  const box1 = document.querySelector('.caseA');
  const box2 = document.querySelector('.caseB');

  box1.style.display = type === 1 ? 'flex' : 'none';
  box2.style.display = type === 2 ? 'flex' : 'none';
};

// panel / open
const openPanel = (obj) => {
  const target = document.querySelector(`.${obj}`);
  
  if (!target) { return; }

  target.classList.add('isOpen');
}

// panel / close
const closePanel = (obj) => {
  const target = document.querySelector(`.${obj}`);
  
  if (!target) { return; }
  
  target.classList.remove('isOpen');
  target.style.width = '';
}
