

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
        id: 'role',
        label: '롤 관리',
        children: [
          { id: 'roleList', label: '롤 목록', url: '/pages/roleList.html' },
          { id: 'roleRegister', label: '롤 등록', url: '/pages/roleRegister.html' },
          { id: 'roleDetail', label: '롤 상세', url: '/pages/roleDetail.html' },
          { id: 'roleHistory', label: '롤 이력', url: '/pages/roleHistory.html' }
        ]
      },
      {
        id: 'rolePermission',
        label: '롤별 권한 관리',
        children: [
          { id: 'permissionList', label: '권한 목록', url: '/pages/permissionList.html' },
          { id: 'permissionRegister', label: '권한 등록', url: '/pages/permissionRegister.html' },
          { id: 'permissionMapping', label: '권한 매핑', url: '/pages/permissionMapping.html' },
        ]
      },
      {
        id: 'userRole',
        label: '사용자 롤 관리',
        children: [
          { id: 'userRoleList', label: '사용자 롤 목록', url: '/pages/userRoleList.html' },
          { id: 'userRoleAssign', label: '롤 할당', url: '/pages/userRoleAssign.html' },
          { id: 'userRoleChange', label: '롤 변경', url: '/pages/userRoleChange.html' },
          { id: 'userRoleHistory', label: '변경 이력', url: '/pages/userRoleHistory.html' }
        ]
      },
      {
        id: 'permissionPolicy',
        label: '권한 정책 관리',
        children: [
          { id: 'policyList', label: '정책 목록', url: '/pages/policyList.html' },
          { id: 'policyRegister', label: '정책 등록', url: '/pages/policyRegister.html' },
          { id: 'policyApply', label: '정책 적용', url: '/pages/policyApply.html' },
          { id: 'policyHistory', label: '정책 이력', url: '/pages/policyHistory.html' }
        ]
      }
    ]
  },

  // 2. 사용자 관리
  {
    id: 'user',
    label: '사용자 관리',
    children: [
      {
        id: 'userInfo',
        label: '사용자 정보 관리',
        children: [
          { id: 'userList', label: '사용자 목록', url: '/pages/userList.html' },
          { id: 'userRegister', label: '사용자 등록', url: '/pages/userRegister.html' },
        ]
      },
      {
        id: 'organization',
        label: '조직 관리',
        children: [
          { id: 'orgList', label: '조직 목록', url: '/pages/orgList.html' },
          { id: 'orgRegister', label: '조직 등록', url: '/pages/orgRegister.html' },
          { id: 'orgTree', label: '조직도 관리', url: '/pages/orgTree.html' },
          { id: 'orgMember', label: '조직별 사용자', url: '/pages/orgMember.html' }
        ]
      },
    ]
  },

  // 3. 게시판 관리
  {
    id: 'board',
    label: '게시판 관리',
    children: [
      {
        id: 'boardManage',
        label: '게시판 설정',
        children: [
          { id: 'boardList', label: '게시판 목록', url: '/pages/boardList.html' },
          { id: 'boardRegister', label: '게시판 등록', url: '/pages/boardRegister.html' },
          { id: 'boardCategory', label: '카테고리 관리', url: '/pages/boardCategory.html' },
          { id: 'boardPermission', label: '게시판 권한', url: '/pages/boardPermission.html' }
        ]
      },
      {
        id: 'commentManage',
        label: '댓글 관리',
        children: [
          { id: 'commentList', label: '댓글 목록', url: '/pages/commentList.html' },
          { id: 'commentReport', label: '신고 댓글', url: '/pages/commentReport.html' },
          { id: 'commentDelete', label: '삭제 댓글', url: '/pages/commentDelete.html' },
          { id: 'commentPolicy', label: '댓글 정책', url: '/pages/commentPolicy.html' }
        ]
      },
      {
        id: 'boardStatistics',
        label: '게시판 통계',
        children: [
          { id: 'boardSummary', label: '게시판 현황', url: '/pages/boardSummary.html' },
          { id: 'boardPostStats', label: '게시글 통계', url: '/pages/boardPostStats.html' },
          { id: 'boardUserStats', label: '사용자별 통계', url: '/pages/boardUserStats.html' },
          { id: 'boardPeriodStats', label: '기간별 통계', url: '/pages/boardPeriodStats.html' }
        ]
      }
    ]
  },

  // 4. 시스템 관리 (4Depth)
  {
    id: 'system',
    label: '시스템 관리',
    children: [
      {
        id: 'systemConfig',
        label: '시스템 설정',
        children: [
          {
            id: 'systemBasic',
            label: '기본 설정',
            children: [
              { id: 'systemBasicInfo', label: '기본 정보', url: '/pages/systemBasicInfo.html' },
              { id: 'systemBasicLocale', label: '언어 설정', url: '/pages/systemBasicLocale.html' },
              { id: 'systemBasicTimezone', label: '시간대 설정', url: '/pages/systemBasicTimezone.html' },
              { id: 'systemBasicTheme', label: '테마 설정', url: '/pages/systemBasicTheme.html' }
            ]
          },
          {
            id: 'systemEnvironment',
            label: '환경 설정',
            children: [
              { id: 'systemEnvDev', label: '개발 환경', url: '/pages/systemEnvDev.html' },
              { id: 'systemEnvTest', label: '테스트 환경', url: '/pages/systemEnvTest.html' },
              { id: 'systemEnvProd', label: '운영 환경', url: '/pages/systemEnvProd.html' },
              { id: 'systemEnvVariable', label: '환경 변수', url: '/pages/systemEnvVariable.html' }
            ]
          },
          {
            id: 'systemBackup',
            label: '백업 및 복구',
            children: [
              { id: 'backupPolicy', label: '백업 정책', url: '/pages/backupPolicy.html' },
              { id: 'backupHistory', label: '백업 이력', url: '/pages/backupHistory.html' },
              { id: 'backupRestore', label: '데이터 복구', url: '/pages/backupRestore.html' },
              { id: 'backupSchedule', label: '백업 스케줄', url: '/pages/backupSchedule.html' }
            ]
          }
        ]
      },
      {
        id: 'systemLog',
        label: '시스템 로그',
        children: [
          { id: 'logAccess', label: '접근 로그', url: '/pages/logAccess.html' },
          { id: 'logError', label: '오류 로그', url: '/pages/logError.html' },
          { id: 'logAction', label: '작업 로그', url: '/pages/logAction.html' },
          { id: 'logApi', label: 'API 로그', url: '/pages/logApi.html' }
        ]
      },
      {
        id: 'systemMonitor',
        label: '시스템 모니터링',
        children: [
          { id: 'monitorServer', label: '서버 상태', url: '/pages/monitorServer.html' },
          { id: 'monitorResource', label: '리소스 현황', url: '/pages/monitorResource.html' },
          { id: 'monitorService', label: '서비스 상태', url: '/pages/monitorService.html' },
          { id: 'monitorAlert', label: '장애 알림', url: '/pages/monitorAlert.html' }
        ]
      },
    ]
  },

  // 5. 개인정보 및 감사 관리
  {
    id: 'privacy',
    label: '개인정보 및 감사 관리',
    children: [
      {
        id: 'privacyAccess',
        label: '개인정보 접근 관리',
        children: [
          { id: 'privacyAccessList', label: '접근 이력', url: '/pages/privacyAccessList.html' },
          { id: 'privacyAccessUser', label: '사용자별 접근 이력', url: '/pages/privacyAccessUser.html' },
          { id: 'privacyAccessTarget', label: '대상별 접근 이력', url: '/pages/privacyAccessTarget.html' },
          { id: 'privacyAccessDownload', label: '다운로드 이력', url: '/pages/privacyAccessDownload.html' }
        ]
      },
      {
        id: 'privacyPolicy',
        label: '개인정보 정책 관리',
        children: [
          { id: 'privacyPolicyList', label: '정책 목록', url: '/pages/privacyPolicyList.html' },
          { id: 'privacyPolicyRegister', label: '정책 등록', url: '/pages/privacyPolicyRegister.html' },
          { id: 'privacyPolicyRetention', label: '보유 기간 설정', url: '/pages/privacyPolicyRetention.html' },
          { id: 'privacyPolicyHistory', label: '정책 변경 이력', url: '/pages/privacyPolicyHistory.html' }
        ]
      },
      {
        id: 'audit',
        label: '감사 관리',
        children: [
          { id: 'auditList', label: '감사 이력', url: '/pages/auditList.html' },
          { id: 'auditUser', label: '사용자별 감사 이력', url: '/pages/auditUser.html' },
          { id: 'auditAction', label: '행위별 감사 이력', url: '/pages/auditAction.html' },
          { id: 'auditExport', label: '감사 데이터 내보내기', url: '/pages/auditExport.html' }
        ]
      },
      {
        id: 'privacyMasking',
        label: '개인정보 마스킹 관리',
        children: [
          { id: 'maskingPolicy', label: '마스킹 정책', url: '/pages/maskingPolicy.html' },
          { id: 'maskingField', label: '마스킹 대상 항목', url: '/pages/maskingField.html' },
          { id: 'maskingException', label: '마스킹 예외 관리', url: '/pages/maskingException.html' },
          { id: 'maskingHistory', label: '마스킹 변경 이력', url: '/pages/maskingHistory.html' }
        ]
      }
    ]
  }
]