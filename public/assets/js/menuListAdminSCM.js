

/**
 * menu.js
 * Breadcrumb 메뉴 데이터
 *
 * id       : 메뉴 고유 ID
 * label    : 메뉴명
 * url      : 페이지 URL (없으면 이동 불가)
 * children : 하위 메뉴 배열
 */

window.APP_MENU = [
  // 1. 권한 관리
  {
    id: 'permission',
    label: '권한 관리',
    children: [
      {
        id: 'roleManage',
        label: '롤 관리',
        url: '',
      },
      {
        id: 'rolePermission',
        label: '롤별 권한 관리',
        url: '',
      },
      {
        id: 'roleUserDefine',
        label: '롤 유저정의',
        url: '',
      },
      {
        id: 'roleUserList',
        label: '롤 유저리스트',
        url: '',
      }
    ]
  },

  // 2. 게시판
  {
    id: 'board',
    label: '게시판',
    children: [
      {
        id: 'boardNotice',
        label: '공지사항',
        url: '',
      },
      {
        id: 'boardQna',
        label: 'Q&A',
        url: '',
      },
      {
        id: 'boardFaq',
        label: 'FAQ',
        url: '',
      },
    ]
  },

  // 3. 개인정보조회 로그
  {
    id: 'privacyLog',
    label: '개인정보조회 로그',
    url: '',
  },
]