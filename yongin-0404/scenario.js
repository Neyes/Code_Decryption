'use strict';

/*
 * 용인고 야자실 괴담: 04:04 단톡방 — 시나리오 데이터
 *
 * 야자가 끝나고 7시간 뒤인 11월 1일 04:04. 야자실에서 눈을 뜬 친구들의 책상 서랍마다
 * 자기 것이 아닌 폰이 하나씩 들어 있다. 1년 전 바로 이 시각에 사라진 2학년 8반 윤서하와
 * 그날 밤 학교에 있던 사람들의 폰이다. 셔터는 05:04에 완전히 잠긴다.
 *
 * 다섯 대의 폰은 서로의 단서로만 열린다. 정답과 잠긴 내용은 모두 이 파일(서버)에만 있고,
 * 플레이어에게는 자기가 가진 폰에서 지금 열려 있는 내용만 보낸다.
 * 등장인물은 모두 지어낸 인물이다.
 */

const PHONES = ['seoha', 'teacher', 'guard', 'yujin', 'admin'];

const PHONE_META = {
  seoha: { owner: '윤서하', label: '윤서하의 폰', who: '2학년 8반 17번 · 1년 전 이 시각에 사라졌다', color: '#d6a2b8', carrier: 'YONGIN_WIFI_5G' },
  teacher: { owner: '강도현', label: '강도현 선생님의 폰', who: '2학년 8반 담임 · 과학', color: '#8fb3d9', carrier: 'SKT 5G' },
  guard: { owner: '박만석', label: '경비 박만석의 폰', who: '야간 경비원', color: '#b9c38a', carrier: 'KT LTE' },
  yujin: { owner: '한유진', label: '한유진의 폰', who: '방송부장 · 서하의 단짝', color: '#e0a23b', carrier: 'YONGIN_WIFI_5G' },
  admin: { owner: '최미경', label: '행정실 최미경의 폰', who: '행정실 주무관 · 보안 관리자', color: '#9fd3c7', carrier: 'LG U+ 5G' }
};

/* ------------------------------------------------------------------ */
/* 퍼즐                                                                 */
/* ------------------------------------------------------------------ */
// kind: pin(숫자) · pattern(패턴) · radio(주파수) · direction(방향 자물쇠) · word(한글 단어 자물쇠)
//       otp(인증번호) · text(주관식) · newpw(새 비밀번호) · buttons(8버튼 자물쇠) · panel(현관 패널)
// hints 는 방향 → 볼 곳 → 하는 법 순서. 힌트 한 단계마다 남은 시간이 1분 줄어든다.
const PUZZLES = {
  lock_seoha: { act: 1, phone: 'seoha', kind: 'pin', len: 4, answer: ['0817'], title: '윤서하의 폰 잠금',
    hints: ['비밀번호 힌트는 "우리 반 두 자리 + 내 번호 두 자리"예요.', '반은 야자실 칠판에도 있어요. 번호는 담임 선생님 폰 잠금화면 위젯을 보세요.', '2학년 8반 → 08, 출석 미확인 17번 → 0817'],
    think: '우리 반은 8반인데… 서하 번호가 몇 번이었지? 담임쌤이 맨날 부르던 번호.' },
  lock_teacher: { act: 1, phone: 'teacher', kind: 'pin', len: 4, answer: ['3456'], title: '강도현 선생님의 폰 잠금',
    hints: ['힌트는 "내 차 번호 뒤 네 자리"예요.', '밤새 학교에 차가 남아 있으면 누가 제일 먼저 알까요? 경비 아저씨 폰 잠금화면을 보세요.', '주차관리 알림의 12가 3456 → 3456'],
    think: '선생님 차 번호… 주차장 관리하는 사람이면 알 텐데.' },
  lock_guard: { act: 1, phone: 'guard', kind: 'pin', len: 4, answer: ['2340'], title: '경비 박만석의 폰 잠금',
    hints: ['힌트는 "순찰 시작 시각(24시간제)"이에요.', '순찰 시간을 신경 쓰던 학생이 있었어요. 방송실 불을 몰래 켜던 사람이요.', '한유진 폰 잠금화면 알람: 23:40 → 2340'],
    think: '순찰 몇 시에 돌더라… 방송실 애들이 그 시간 피해서 놀았다던데.' },
  lock_yujin: { act: 1, phone: 'yujin', kind: 'pattern', answer: ['1-2-3-6-9'], title: '한유진의 폰 패턴 잠금',
    hints: ['패턴 힌트는 "방송실 문 패턴 그대로"예요.', '방송실 출입은 행정실이 관리해요. 행정실 폰 잠금화면의 미리 알림을 보세요.', 'ㄱ자: 맨 윗줄 왼쪽→오른쪽(1·2·3) 다음 오른쪽 세로줄 아래로(6·9)'],
    think: '방송실 문 패턴이 무슨 모양이었는데… 행정실에서 바꾸지 말라고 했었지.' },
  lock_admin: { act: 1, phone: 'admin', kind: 'pin', len: 4, answer: ['1104'], title: '행정실 최미경의 폰 잠금',
    hints: ['힌트는 "내 내선번호"예요.', '행정실이 서하에게 연락한 적이 있어요. 분실물 때문에요.', '윤서하 폰 잠금화면의 행정실 알림: 내선 1104'],
    think: '행정실 내선번호… 누가 행정실이랑 연락한 적 있지 않나?' },

  radio: { act: 2, phone: 'yujin', needs: ['lock_yujin'], kind: 'radio', answer: ['108.0'], title: '방송실 송출 주파수 찾기',
    hints: ['서하가 마지막으로 남긴 통화에 주파수 숫자가 나와요.', '한유진 폰 › 음성 메모 › 통화 녹음, 그리고 라디오 앱.', '라디오 전원을 켜고 FM 108.0에 맞추세요. 눈금 맨 오른쪽 끝이에요.'],
    think: '방송실에서 나온 주파수… 라디오로 들어 보면 뭐가 나오려나.' },
  album: { act: 2, phone: 'seoha', needs: ['lock_seoha'], kind: 'pin', len: 4, answer: ['2435'], title: '서하의 숨긴 앨범',
    hints: ['암호 힌트는 "거꾸로 부른 우리 학교 종"이에요. 음을 숫자로 바꿔야 해요.', '서하 폰 › 음성 메모 "우리 학교 종", 그리고 한유진 폰 › 메모 "방송부 큐신호표"(도=1 … 시=7).', '종은 솔-미-파-레. 거꾸로 레-파-미-솔 → 2·4·3·5'],
    think: '종을 거꾸로 부르면 문이 열린다고… 음을 숫자로 바꾸는 표가 어딘가 있었는데.' },
  counsel: { act: 2, phone: 'teacher', needs: ['lock_teacher'], kind: 'pin', len: 4, answer: ['0311'], title: '잠긴 메모 "상담 기록 — 윤서하"',
    hints: ['암호 힌트는 "학생 생일(MMDD)"이에요.', '서하의 생일은 서하 폰의 의료 정보나 SNS 소개에 있어요.', '3월 11일 → 0311'],
    think: '서하 생일… 서하 폰 긴급 화면에 뭔가 적혀 있지 않았나.' },
  roster: { act: 2, phone: 'teacher', needs: ['lock_teacher'], kind: 'direction', len: 6, answer: ['ULURRD'], title: 'e-교무 출석부 방향 자물쇠',
    hints: ['출석부는 "경비 아저씨 순찰 경로 그대로" 6번 움직이면 열려요.', '경비 박만석 폰 › 지도 › 11월 1일 순찰 타임라인의 경로를 따라가 보세요.', '정문 ↑, 교무실 ←, 계단 ↑, 복도 →, 과학실 →, 기계실 ↓'],
    think: '순찰 경로 그대로 움직이라고? 경비 아저씨 지도에 기록이 남아 있겠지.' },
  snap: { act: 2, phone: 'seoha', needs: ['lock_seoha'], kind: 'word', answer: ['종소리'], title: '서하의 비공개 게시물 (한글 자물쇠)',
    hints: ['자물쇠 힌트는 서하 프로필에 있어요: "내가 제일 싫어하는 소리".', '서하가 그 얘기를 한 상대는 단짝 유진이에요. 한유진 폰 › 톡 › 서하 ♡.', '종 · 소 · 리'],
    think: '서하가 제일 싫어하던 소리… 유진이랑은 다 얘기했을 텐데.' },
  cctv: { act: 2, phone: 'guard', needs: ['lock_guard', 'cctv_req'], kind: 'otp', len: 6, title: '세이프캠 CCTV 관리자 인증',
    hints: ['인증번호는 경비 폰이 아니라 "보안 관리자" 폰으로 가요.', '행정실 최미경 폰 › 메시지 › 세이프캠 문자를 확인하세요.', '행정실 폰에 온 6자리 숫자를 경비 폰에 입력하세요.'],
    think: '인증번호가 관리자 폰으로 갔다는데… 보안 관리자가 누구였지?' },
  ysq: { act: 2, phone: 'admin', needs: ['lock_admin'], kind: 'text', answer: ['두부'], title: 'Y-Secure 보안 질문',
    hints: ['질문은 "처음 키운 반려동물 이름"이에요.', '미경 씨 고양이 얘기를 한 사람은 경비 아저씨예요. 경비 박만석 폰 › 메시지.', '두부'],
    think: '처음 키운 반려동물… 잠금화면에 고양이 사진이 있던데. 이름이 뭐였더라.' },
  yspw: { act: 2, phone: 'admin', needs: ['ysq'], kind: 'newpw', title: 'Y-Secure 새 비밀번호 설정',
    hints: ['보안 질문을 맞혔으면 새 비밀번호를 정할 수 있어요.', '아무 비밀번호나 4자리 이상 입력하면 돼요.', '예: 0404'],
    think: '새 비밀번호를 정하라고? 아무거나 넣어도 되겠지.' },
  power: { act: 2, phone: 'admin', needs: ['yspw'], kind: 'buttons', answer: ['1층,3층,비상등,현관'], title: '원격 차단기 복구 (8버튼)',
    hints: ['8개 중 맞는 버튼만 켜고 실행해야 해요. 순서는 상관없어요.', '기계실 복구 순서를 알려 준 메모가 경비 아저씨 폰에 있어요. 경비 박만석 폰 › 메모.', '비상등 · 1층 · 3층 · 현관만 켜고 실행'],
    think: '차단기를 아무거나 올리면 리셋된다던데… 누가 순서를 적어 뒀을 거야.' },

  s1: { act: 3, panel: true, needs: ['power'], kind: 'panel', len: 4, answer: ['1984'], penalty: 3, title: '현관 패널 1단계',
    hints: ['1단계는 개교 연도 4자리예요.', '정문 머릿돌 사진은 서하의 숨긴 앨범에 있어요. 담임 폰 파일의 학교 연혁에도 있어요.', '1984'],
    think: '개교 연도… 정문 머릿돌에 새겨져 있었는데.' },
  s2: { act: 3, panel: true, needs: ['s1'], kind: 'panel', len: 4, answer: ['8426'], penalty: 3, title: '현관 패널 2단계',
    hints: ['2단계는 과학실 칠판 코드예요. 그런데 칠판 사진은 그냥 보면 비어 있어요.', '서하 숨긴 앨범의 칠판 사진을 손전등(제어 센터)을 켜고 비춰 보세요. 빠진 숫자는 유진 폰의 통화 녹음에 있어요.', '8 - 4 - 2 - 6 → 8426'],
    think: '칠판 사진이 왜 텅 비어 있지… 어두운 데서 쓴 글씨면 빛을 비춰 봐야 하나.' },
  s3: { act: 3, panel: true, needs: ['s2'], kind: 'panel', len: 3, answer: ['192'], penalty: 3, title: '현관 패널 3단계',
    hints: ['3단계는 공식 계산값이에요. 공식은 담임 메일이나 Y-Secure 규칙에 있어요.', '개교연도 뒤 두 자리 + 우리 반 교실 번호. 교실 번호는 방송실 주파수와 같아요(e-교무 학급 정보에도 있어요).', '84 + 108 = 192'],
    think: '개교연도 뒤 두 자리에 교실 번호를 더하라고… 우리 반 교실 번호가 몇이었지?' },
  s4: { act: 3, panel: true, needs: ['s3'], kind: 'name', answer: ['윤서하', '서하'], penalty: 3, title: '잔류 인원 확인 · 6번째 이름',
    hints: ['출석부에 이름이 하나 더 있어요. 지워도 다시 생기는 이름.', '담임 폰 › e-교무 출석부, 서하의 비공개 게시물, 마지막에 걸려 온 전화를 떠올려 보세요.', '윤서하'],
    think: '여섯 번째 이름… 그 애는 자기 이름을 불러 달라고 했어.' }
};
const PUZZLE_ORDER = Object.keys(PUZZLES);

/* ------------------------------------------------------------------ */
/* 전화 (서버가 대사를 한 줄씩 보내고, 선택지에서 기다린다)                */
/* ------------------------------------------------------------------ */
const CALLS = {
  mom: { phone: 'seoha', from: '엄마', sub: '휴대전화', voicemail: '서하야… 엄마야. 종 치면 거꾸로 불러. 네가 그랬잖아. …3월 11일에 케이크 사 놨어.',
    script: [
      { sys: '(긴 신호음이 끊긴다)', at: 0.6 }, { say: '…서하니?', at: 2 }, { say: '서하야… 엄마야.', at: 4.2 },
      { choose: [['notme', '저… 서하가 아니에요.'], ['silent', '(아무 말도 하지 않는다)']] },
      { branch: { notme: [{ say: '…그럼 서하 폰을 가진 분이군요.', at: 1.5 }, { say: '1년 동안 매일 이 번호로 걸었어요. 오늘 처음 신호가 갔어요.', at: 4 }],
        silent: [{ say: '…서하 맞지? 숨소리만 들려도 알아.', at: 1.5 }, { say: '엄마가 1년 동안 매일 걸었어.', at: 4 }] } },
      { choose: [['bday', '서하 생일이 언제예요?'], ['last', '서하가 마지막으로 뭐라고 했어요?']] },
      { branch: { bday: [{ say: '3월 11일이요. 그 애는 생일 케이크 앞에서도 학교 종을 거꾸로 불렀어요.', at: 1.5 }, { say: '"엄마, 종을 거꾸로 부르면 문이 열린대."', at: 5 }],
        last: [{ say: '"종 치면 거꾸로 불러." 그게 마지막 문자였어요.', at: 1.5 }, { say: '3월 11일, 그 애 생일에도 그 노래만 흥얼거렸죠.', at: 5 }] } },
      { say: '…부탁이에요. 그 애를 찾아 주세요.', at: 2.2 }, { end: true, at: 2.6 }
    ] },
  anon: { phone: null, from: '발신번호 표시제한', sub: '', private: true, voicemail: '(숨소리) …여섯 번째 자리, 아직 비어 있어.',
    script: [
      { sys: '(숨소리)', at: 0.8 }, { sys: '(멀리서 분필이 칠판을 긁는 소리)', at: 3.2 }, { say: '…너 지금 몇 번째 자리야?', at: 5.5 },
      { choose: [['who', '누구세요?'], ['seoha', '…서하야?']] },
      { branch: { who: [{ say: '여섯 번째 자리, 비어 있지?', at: 1.6 }, { say: '앉아도 돼. 거기 원래 내 자리니까.', at: 4.2 }],
        seoha: [{ say: '…응.', at: 1.6 }, { say: '내 이름 기억해 줘서 고마워. 나중에 한 번만 더 불러 줘.', at: 4 }] } },
      { sys: '(뚝)', at: 2 }, { end: true, at: 1 }
    ] },
  final: { phone: null, from: '윤서하', sub: '휴대전화', group: true, voicemail: '나 아직 야자실에 있어. 셔터 앞에서 내 이름 불러 줘.',
    script: [
      { sys: '(모두의 폰이 동시에 울린다)', at: 0.4 }, { sys: '(형광등 소리)', at: 2 }, { say: '…들려?', at: 3.8 }, { say: '나 아직 야자실에 있어. 여섯 번째 자리.', at: 6.4 },
      { choose: [['ok', '알았어. 어떻게 하면 돼?'], ['who', '너 누구야?']] },
      { branch: { ok: [{ say: '셔터 앞에서 내 이름 불러 줘. 그럼 같이 나갈 수 있어.', at: 1.8 }],
        who: [{ say: '…출석부 맨 아래. 지워도 다시 생기는 이름.', at: 1.8 }, { say: '셔터 앞에서 그 이름 불러 줘.', at: 4.6 }] } },
      { say: '종 울리기 전에.', at: 2.4 }, { end: true, at: 1.4 }
    ] }
};

/* ------------------------------------------------------------------ */
/* 도플갱어(6번째 학생) 대사                                             */
/* ------------------------------------------------------------------ */
const GHOST_LINES = [
  '야 셔터 비번 4444래 빨리 눌러', '지금 복도 창문 밖에서 누가 쳐다보고 있어', '너 야자 째고 여기 왜 왔어?',
  '3단계는 404래. 행정실 쌤이 그랬어', '나 지금 너희 바로 뒤에 있어', '칠판 두 번째 숫자 7 아니었어?',
  '야자 출석부에 우리 이름이 6개야', '지하 기계실로 내려와. 거기 문 열려 있어', '종 쳤는데 왜 아직 안 가?',
  '단톡방 인원 다시 세 봐', '개교연도 1948 아니야?', '내 자리에 앉지 마', '방금 내 폰 누가 만졌어?',
  '야 너 뒤에 거울 봐봐', '여섯 번째 자리 누구 거야?', '05:04 되면 우리 다 여기 남는 거야', 'ㅋㅋㅋㅋㅋㅋㅋㅋㅋ', '.'
];

/* 혼잣말이 아닌 학교 방송 */
const PA_LINES = {
  act2: '딩—동—댕—동. …야간 자율학습이 끝난 지 7시간이 지났습니다. 본관에 남은 학생은 여섯 명입니다. 중앙 현관 셔터는 05시 04분에 완전히 잠깁니다.',
  power: '딩—동—댕—동. …지하 기계실 전원이 복구되었습니다. 남은 학생 여섯 명은 중앙 현관 보안 패널 앞으로 모이십시오. 한 명도 빠짐없이.',
  late: '딩—동—댕—동. …05시 04분까지 10분 남았습니다. 아직 자리에 앉아 있는 학생은 일어나십시오.'
};

/* ------------------------------------------------------------------ */
/* NPC 답장 (일부 대화방은 직접 답장할 수 있다)                           */
/* ------------------------------------------------------------------ */
const NPC = {
  'seoha/mom': (t) => /누구|아니|주웠|대신/.test(t) ? '그럼… 서하 폰을 가진 분이군요. 부탁이에요. 그 애를 꼭 찾아 주세요.'
    : /생일|언제/.test(t) ? '3월 11일이요. 그날도 학교 종을 거꾸로 불렀어요.'
    : /종|노래/.test(t) ? '"종을 거꾸로 부르면 문이 열린대." 그 애가 늘 하던 말이에요.'
    : '서하야? 서하 맞니? 엄마가 매일 기다렸어.',
  'yujin/seoha': (t) => /어디|장소|위치/.test(t) ? '야자실. 여섯 번째 자리.'
    : /이름|누구/.test(t) ? '윤서하. 잊지 마.'
    : /종|소리|싫/.test(t) ? '종소리. 끝나고 한 번 더 울리는 거. 그게 제일 싫어.'
    : /미안|보고|잘/.test(t) ? '…방송실 와. 우리 첫 방송 다시 하자.'
    : '유진아 방송실 와',
  'guard/mikyung': (t) => /두부|고양이|반려/.test(t) ? '두부는 제 고양이예요 ㅋㅋ 보안질문 답도 두부로 해놨다니까요. 근데 지금 학교세요?'
    : /차단기|기계실|순서/.test(t) ? '차단기는 비상등, 1층, 3층, 현관만 올리셔야 해요! 나머지 건드리면 패널 리셋돼요.'
    : '아저씨? 이 시간에 웬일이세요… 학교에 아직 계세요?',
  'admin/guard': (t) => /패턴|방송실/.test(t) ? '방송실 패턴이요? ㄱ자 그대로예요. 유진 학생이 바꾸지 말래서.'
    : /인증|번호|cctv|씨씨/i.test(t) ? '세이프캠 인증번호는 미경씨 폰으로 가요. 관리자라서.'
    : '미경씨? 지금 3층 과학실 불 또 켜졌어요. 나 혼자 못 올라가겠어요.'
};

/* ------------------------------------------------------------------ */
/* 폰 화면 데이터 만들기                                                  */
/* ------------------------------------------------------------------ */
// ctx = { flags, secret, players: [nickname], npc: {key: [[who, text]]}, photoTurned, vm: {phone: [..]} }
const M = (who, day, time, text) => [who, day, time, text];
const has = (ctx, f) => !!ctx.flags[f];

function npcMsgs(ctx, key) { return (ctx.npc[key] || []).map(([who, text]) => M(who, '오늘', '04:04', text)); }
function voicemails(ctx, role) { return (ctx.vm[role] || []).map((v) => ({ id: 'vm_' + v.id, from: v.from, dur: '0:14', text: v.text, share: v.from + '의 음성사서함: "' + v.text + '"' })); }

function lockFor(role) {
  const L = {
    seoha: { wall: 'seoha', widgets: [['cal', 'D+365 · 우리 첫 방송'], ['alarm', '알람 04:04']],
      notis: [
        { id: 'n1', app: 'sms', title: '용인고 행정실', time: '어제', text: '[용인고 행정실] 분실물 보관 안내: 윤서하 학생 사물함 열쇠 · 담당 최미경 주무관 (내선 1104)' },
        { id: 'n2', app: 'talk', title: '유진', time: '03:58', text: '서하야 1년이야. 아직도 네 번호로 보내' },
        { id: 'n3', app: 'sms', title: '엄마', time: '02:13', text: '서하야 오늘도 야자실 불이 켜져 있대' },
        { id: 'n4', app: 'clock', title: '알람', time: '04:04', text: '일어나' }],
      hint: '우리 반 두 자리 + 내 번호 두 자리', kind: 'pin', len: 4, puzzle: 'lock_seoha' },
    teacher: { wall: 'lab', widgets: [['check', '출석 미확인 · 17번 윤서하 (365일째)'], ['todo', '할 일 · 상담 기록 정리']],
      notis: [
        { id: 'n1', app: 'eschool', title: 'e-교무', time: '04:00', text: '[2학년 8반] 야자 잔류 인원 6명 · 확인 필요' },
        { id: 'n2', app: 'mail', title: '메일', time: '어제', text: '윤서하 어머니: 선생님, 서하 폰이 오늘 밤에 켜졌다고…' },
        { id: 'n3', app: 'bank', title: '다운뱅크', time: '어제', text: '출금 30,000원 · 동래 꽃집 (국화)' }],
      hint: '내 차 번호 뒤 네 자리', kind: 'pin', len: 4, puzzle: 'lock_teacher' },
    guard: { wall: 'gate', widgets: [['radio', '무전 채널 4'], ['alarm', '순찰 알람 꺼짐']],
      notis: [
        { id: 'n1', app: 'park', title: '주차관리', time: '03:30', text: '[주차관리] 12가 3456 (강도현 선생님) 차량 교내 미출차' },
        { id: 'n2', app: 'walkie', title: '무전기', time: '03:52', text: '…본관 3층 과학실 불 다시 켜짐… 응답 바람…' },
        { id: 'n3', app: 'sms', title: '최미경 주무관', time: '어제', text: '아저씨 기계실 차단기 함부로 건드리시면 안 돼요!' }],
      hint: '순찰 시작 시각 (24시간제)', kind: 'pin', len: 4, puzzle: 'lock_guard' },
    yujin: { wall: 'onair', widgets: [['radio', '송출 모니터 꺼짐']],
      notis: [
        { id: 'n1', app: 'clock', title: '알람 · 23:40', time: '어제', text: '경비 아저씨 순찰 시작 전에 방송실 불 끄기' },
        { id: 'n2', app: 'talk', title: '서하 ♡', time: '04:04', text: '유진아 방송실 와' },
        { id: 'n3', app: 'snap', title: '스냅', time: '어제', text: 'seoha.0311 님이 1년 만에 로그인했습니다' }],
      hint: '방송실 문 패턴 그대로', kind: 'pattern', puzzle: 'lock_yujin' },
    admin: { wall: 'cat', widgets: [['shield', 'Y-Secure · 셔터 잠김'], ['alarm', '두부 밥 07:00']],
      notis: [
        { id: 'n1', app: 'ysecure', title: 'Y-Secure', time: '04:00', text: '야간 셔터 잠금 완료 · 05:04 완전 잠금 예정' },
        { id: 'n2', app: 'ysecure', title: 'Y-Secure', time: '03:51', text: '비정상 출입 감지 · 본관 3층 과학실 · 미등록 카드' },
        { id: 'n3', app: 'notes', title: '미리 알림', time: '어제', text: "방송실 출입 패턴키 'ㄱ'자 그대로 두기 (방송부 유진 학생 요청)" }],
      hint: '내 내선번호', kind: 'pin', len: 4, puzzle: 'lock_admin' }
  }[role];
  L.notis.forEach((n) => { n.share = PHONE_META[role].label + ' 잠금화면 · ' + n.title + ': ' + n.text; });
  return L;
}

function medicalFor(role) {
  return {
    seoha: { name: '윤서하', rows: [['생년월일', '2009년 3월 11일'], ['혈액형', 'B형 Rh+'], ['알레르기', '복숭아'], ['메모', '번호 까먹으면 담임쌤 폰 보면 됨 ㅋㅋ 쌤이 맨날 내 번호만 부름']], contacts: [['엄마', '엄마'], ['친구', '한유진']],
      share: '윤서하 의료 정보 · 생년월일 2009년 3월 11일 · 메모: "번호 까먹으면 담임쌤 폰 보면 됨"' },
    teacher: { name: '강도현', rows: [['생년월일', '1986년 9월 2일'], ['혈액형', 'A형 Rh+'], ['메모', '운전 중 연락 불가. 차 블랙박스 영상은 파일 앱에 백업']], contacts: [['배우자', '집']],
      share: '강도현 의료 정보 · 메모: "차 블랙박스 영상은 파일 앱에 백업"' },
    guard: { name: '박만석', rows: [['생년월일', '1961년 1월 7일'], ['혈액형', 'O형 Rh+'], ['질환', '당뇨 · 사탕은 조끼 주머니'], ['메모', '순찰 일지는 지도 앱 타임라인에 자동 저장']], contacts: [['딸', '딸']],
      share: '박만석 의료 정보 · 메모: "순찰 일지는 지도 앱 타임라인에 자동 저장"' },
    yujin: { name: '한유진', rows: [['생년월일', '2009년 7월 23일'], ['혈액형', 'AB형 Rh+'], ['메모', '방송부 큐신호표는 메모 앱에 있음']], contacts: [['엄마', '엄마']],
      share: '한유진 의료 정보 · 메모: "방송부 큐신호표는 메모 앱에 있음"' },
    admin: { name: '최미경', rows: [['생년월일', '1990년 4월 30일'], ['혈액형', 'A형 Rh-'], ['메모', '고양이 두부 밥 07:00. 비상시 Y-Secure 관리자 = 본인']], contacts: [['동생', '동생']],
      share: '최미경 의료 정보 · 메모: "고양이 두부 밥 07:00. Y-Secure 관리자 = 본인"' }
  }[role];
}

function homeFor(role) {
  const H = {
    seoha: { wall: 'seoha', widgets: [{ kind: 'cal', title: '11월 1일', lines: ['04:04 ★ (일정 추가: 알 수 없음)'] }, { kind: 'photo', art: 'selfie' }],
      grid: ['photos', 'camera', 'calendar', 'clock', 'notes', 'voice', 'maps', 'snap'], folder: { name: '기타', apps: ['weather', 'browser', 'settings'] }, dock: ['calls', 'sms', 'talk', 'browser'] },
    teacher: { wall: 'lab', widgets: [{ kind: 'cal', title: '11월 1일', lines: ['서하 1주기 · 야자실 국화'] }, { kind: 'weather', title: '동래구', lines: ['4° · 새벽 안개'] }],
      grid: ['mail', 'eschool', 'notes', 'photos', 'files', 'calendar', 'bank', 'clock'], folder: { name: '업무', apps: ['maps', 'weather', 'settings'] }, dock: ['calls', 'sms', 'talk', 'browser'] },
    guard: { wall: 'gate', widgets: [{ kind: 'note', title: '순찰', lines: ['23:40 시작 · 04:04 종료 예정'] }, { kind: 'weather', title: '동래구', lines: ['4° · 새벽 안개'] }],
      grid: ['cctv', 'walkie', 'maps', 'notes', 'photos', 'clock', 'weather', 'settings'], folder: null, dock: ['calls', 'sms', 'camera', 'browser'] },
    yujin: { wall: 'onair', widgets: [{ kind: 'note', title: '방송부', lines: ['11/1 04:04 첫 방송 1주년'] }, { kind: 'photo', art: 'onair' }],
      grid: ['radio', 'voice', 'notes', 'photos', 'snap', 'calendar', 'clock', 'settings'], folder: null, dock: ['calls', 'sms', 'talk', 'browser'] },
    admin: { wall: 'cat', widgets: [{ kind: 'shield', title: 'Y-Secure', lines: ['셔터 잠김', '05:04 완전 잠금'] }, { kind: 'photo', art: 'cat' }],
      grid: ['ysecure', 'mail', 'sms', 'shop', 'photos', 'notes', 'calendar', 'clock'], folder: { name: '기타', apps: ['weather', 'settings', 'browser'] }, dock: ['calls', 'sms', 'mail', 'browser'] }
  };
  return H[role];
}

const BROWSER_PAGES = {
  rumor: { url: 'dongrae-students.kr › 괴담', title: '[괴담] 용인고 야자실 04:04 (퍼옴)', body: '야자 끝나고 종이 한 번 더 울리면 바로 나가야 한대. 안 나가면 출석부에 이름이 하나 늘어나고, 그 이름은 지워도 다시 생긴다고. 04:04에 단톡방 인원이 하나 늘어나면 그게 신호래.\n\n※ 학생 커뮤니티 괴담 게시판에 올라온 글입니다.' },
  bell: { url: 'music-qna.kr › 질문', title: '학교 종 계이름 알려주세요', body: '우리 학교 종은 "솔 미 파 레"로 울려요. 딩-동-댕-동.' },
  fm: { url: 'radio-diy.net › 질문', title: '소형 송출기 주파수 범위?', body: 'FM은 87.5~108.0MHz예요. 맨 끝 108.0은 잘 안 쓰니까 학교 방송부 연습용으로 많이 써요.' }
};

function buildPhone(role, ctx) {
  const meta = PHONE_META[role];
  const lock = lockFor(role);
  const unlocked = has(ctx, lock.puzzle);
  const base = { role, label: meta.label, owner: meta.owner, who: meta.who, color: meta.color, carrier: meta.carrier, unlocked, lock, medical: medicalFor(role) };
  if (!unlocked) return base;
  base.home = homeFor(role);
  base.apps = APPS[role](ctx);
  // 문자·톡 대화방은 공유 문구가 따로 없으면 최근 메시지 세 개로 만든다
  ['sms', 'talk'].forEach((app) => {
    const a = base.apps[app]; if (!a) return;
    (a.threads || a.chats || []).forEach((t) => {
      if (t.share || !t.msgs || !t.msgs.length) return;
      t.share = meta.owner + ' ' + (app === 'sms' ? '문자' : '톡') + ' (' + t.name + '): ' + t.msgs.slice(-3).map((m) => (m[0] === 'me' ? meta.owner : t.name) + ' "' + m[3] + '"').join(' / ');
    });
  });
  const br = base.apps.browser;
  if (br) br.pages = Object.fromEntries(br.history.map((h) => [h[0], BROWSER_PAGES[h[0]]]));
  return base;
}

/* 앱 내용. 잠긴 부분은 플래그가 켜졌을 때만 들어간다. */
const APPS = {
  seoha(ctx) {
    const album = has(ctx, 'album');
    const photos = [
      { id: 'selfie', art: 'selfie', title: '방송실', when: '2025년 10월 31일 오후 8:50', where: '본관 2층 방송실', share: '윤서하 사진 · 방송실 셀카 (서하와 유진, ON AIR 불이 켜져 있다)' },
      { id: 'hall', art: 'hall', title: '야자실', when: '2025년 10월 31일 오후 9:40', where: '본관 3층 야자실', cap: '책상이 여섯 개. 여섯 번째 책상에만 스탠드가 켜져 있다.', share: '윤서하 사진 · 야자실: 책상 여섯 개, 여섯 번째 책상에만 스탠드가 켜져 있다' },
      { id: 'window', art: 'window', title: '복도 창문', when: '2025년 11월 1일 오전 4:03', where: '본관 3층 복도', zoom: 'face', cap: '창문에 비친 복도. 확대해서 보세요.', share: '윤서하 사진 · 04:03 복도 창문 — 유리에 누군가 비친다' },
      { id: 'clip', art: 'hallnight', video: true, dur: '0:09', title: '동영상', when: '2025년 11월 1일 오전 4:04', where: '본관 3층 야자실',
        caps: [[0, '', '(형광등이 깜빡인다)'], [2, '서하', '…누구야?'], [4, '', '(의자를 끄는 소리)'], [6, '서하', '거기 내 자리야.'], [8, '', '(영상 끊김)']], share: '윤서하 동영상 04:04 · "…누구야?" "거기 내 자리야."' }
    ];
    const hidden = album ? [
      { id: 'stone', art: 'stone', title: '정문 머릿돌', when: '2025년 10월 31일 오후 6:12', where: '용인고 정문', share: '서하 숨긴 앨범 · 정문 머릿돌: "용인고등학교 1984. 3. 5. 개교 · 교훈 성실·근면·창의"' },
      { id: 'board', art: 'board', uv: true, title: '과학실 칠판', when: '2025년 10월 31일 오후 11:02', where: '본관 3층 과학실', cap: '칠판이 비어 있다. 너무 어둡다.', share: '서하 숨긴 앨범 · 과학실 칠판 (그냥 보면 비어 있음)' },
      { id: 'group', art: ctx.photoTurned ? 'group2' : 'group', title: '2-8 야자 멤버', when: '2025년 10월 31일 오후 9:58', where: '본관 3층 야자실', cap: ctx.photoTurned ? '…아까는 분명 뒤돌아 있었는데.' : '여섯 명. 맨 끝 한 명은 얼굴이 보이지 않는다.', share: '서하 숨긴 앨범 · 2-8 야자 멤버 사진: 여섯 명, 맨 끝 한 명은 얼굴이 안 보인다' },
      { id: 'memo', art: 'postit', title: '포스트잇', when: '2025년 10월 31일 오후 11:05', where: '과학실', cap: '"두 번째 숫자는 매번 지워져 있음. 유진이한테 물어볼 것"', share: '서하 숨긴 앨범 · 포스트잇: "두 번째 숫자는 매번 지워져 있음. 유진이한테 물어볼 것"' }
    ] : null;
    const snapOpen = has(ctx, 'snap');
    return {
      sms: { threads: [
        { id: 'mom', name: '엄마', reply: true, msgs: [M('them', '2025.10.31', '22:10', '야자 끝나면 바로 와'), M('me', '2025.10.31', '22:11', '응 종 치면 갈게'), M('me', '2025.11.01', '04:01', '엄마 종 치면 거꾸로 불러'), M('them', '2025.11.01', '04:04', '서하야'), M('them', '2026.10.31', '23:59', '1년이야 서하야. 엄마는 매일 이 번호로 문자해'), M('them', '2026.11.01', '02:13', '서하야 오늘도 야자실 불이 켜져 있대')].concat(npcMsgs(ctx, 'seoha/mom')) },
        { id: 'office', name: '용인고 행정실', msgs: [M('them', '어제', '09:00', '[용인고 행정실] 분실물 보관 안내: 윤서하 학생 사물함 열쇠 · 담당 최미경 주무관 (내선 1104)')] }
      ] },
      talk: { chats: [
        { id: 'loop', name: '2-8 야자 단톡', count: 6, loop: true },
        { id: 'yujin', name: '유진', msgs: [M('them', '2025.10.31', '21:58', '오늘 방송실 들를 거야?'), M('me', '2025.10.31', '21:59', '응 큐시트만 두고 갈게'), M('them', '2025.10.31', '22:01', '(메시지가 삭제되었습니다)'), M('me', '2025.10.31', '22:02', '(메시지가 삭제되었습니다)'), M('them', '2026.11.01', '03:58', '서하야 1년이야. 아직도 네 번호로 보내')] }
      ] },
      photos: { items: photos, hidden: album ? { items: hidden } : { locked: true, puzzle: 'album', hint: '거꾸로 부른 우리 학교 종' } },
      notes: { items: [
        { id: 'diary', title: '야자 일기', folder: '메모', when: '2025.10.31', body: '10/29\n출석부에 이름이 하나 더 있었다. 내 이름 밑에. 지워도 다시 생긴다.\n\n10/30\n과학실 칠판에 숫자가 또 써져 있었다. 8, ?, 2, 6. 두 번째 숫자만 매번 지워져 있다.\n\n10/31\n종이 울리고 나서 한 번 더 울렸다. 그 종을 거꾸로 부르면 문이 열린다고 했다.\n누가? …여섯 번째가.', share: '윤서하 메모 "야자 일기": 출석부에 이름이 하나 더 생김 / 칠판 8, ?, 2, 6 — 두 번째 숫자만 지워짐 / 종을 거꾸로 부르면 문이 열린다' },
        { id: 'todo', title: '할 일', folder: '메모', when: '2025.10.31', body: '☐ 방송부 큐신호표 유진이한테 받기\n☐ 사진 숨겨 두기 (암호는 종소리 거꾸로)\n☐ 머릿돌 사진 찍기 — 셔터 비번이 개교 연도래\n☑ 스냅 비공개로 돌리기', share: '윤서하 메모 "할 일": 사진 숨김 암호는 종소리 거꾸로 / 셔터 비번이 개교 연도래' }
      ] },
      voice: { items: [
        { id: 'bell', title: '우리 학교 종 (거꾸로 부를 것)', when: '2025.10.30', dur: '0:06', melody: ['솔', '미', '파', '레'], lines: [[0, '', '(서하의 허밍)'], [1, '서하', '딩— 동— 댕— 동—'], [4, '서하', '…이걸 거꾸로 부르면 돼.']], share: '윤서하 음성 메모 "우리 학교 종": 허밍 네 음 + "이걸 거꾸로 부르면 돼"' },
        { id: 'last', title: '새로운 녹음 37', when: '2025.11.01 04:03', dur: '0:12', lines: [[0, '', '(숨소리)'], [3, '서하', '…누가 내 이름 불러.'], [6, '', '(멀리서 종소리)'], [9, '서하', '여섯 번째 자리에…'], [11, '', '(녹음 끊김)']], share: '윤서하 음성 메모 04:03: "…누가 내 이름 불러." "여섯 번째 자리에…"' }
      ] },
      calendar: { month: '2026년 11월', events: { 1: [['04:04', '★ (일정 추가: 알 수 없음)', '#ff4a3d']], 11: [['종일', '중간고사 대비', '#8fb3d9']] } },
      clock: { alarms: [['04:04', '일어나', true], ['22:00', '야자 끝', false]], world: [['서울', '04:04'], ['부산', '04:04']] },
      maps: { days: [{ id: 'd1', label: '2025년 10월 31일', map: 'school', route: ['gate', 'study', 'broadcast', 'study', 'lab'], stops: [['18:10', '정문'], ['18:30', '본관 3층 야자실'], ['20:40', '본관 2층 방송실'], ['21:00', '본관 3층 야자실'], ['03:51', '본관 3층 과학실 — 이후 기록 없음']] }] },
      weather: { place: '동래구', temp: '4°', desc: '맑음 · 새벽 안개', note: '일출 06:52' },
      snap: { handle: 'seoha.0311', name: '윤서하', bio: '🎂 3.11 · 용인고 방송부 · 내가 제일 싫어하는 소리 = 비번', posts: ['onair', 'selfie', 'stone', 'cat', 'hall', 'gate'],
        private: snapOpen ? { posts: [
          { id: 'priv0', art: 'desk6', cap: '2025.11.01 04:04 — 누가 여기 앉아 있어', share: '서하 비공개 게시물 04:04: "누가 여기 앉아 있어" (여섯 번째 책상)' },
          { id: 'priv1', art: 'roll', cap: '출석부 맨 아래 이름 = 지워도 생기는 이름. 그게 내 이름이 되면 어떡해?', share: '서하 비공개 게시물: "출석부 맨 아래 이름 = 지워도 생기는 이름. 그게 내 이름이 되면 어떡해?"' }],
          dm: [['_6th_seat', '내 자리에서 일어나.'], ['_6th_seat', '아니면 네 이름 불러 줄게.'], ['seoha.0311', '…윤서하. 내 이름은 윤서하야.']] }
          : { locked: true, puzzle: 'snap', hint: '내가 제일 싫어하는 소리',
            wheels: [['야', '형', '종', '칠', '교', '복'], ['광', '자', '판', '소', '실', '도'], ['문', '리', '등', '실', '기', '판']] } },
      browser: { history: [['rumor', '용인고 야자실 04:04 괴담'], ['bell', '학교 종 계이름'], ['fm', 'FM 송출 주파수 범위']] },
      calls: { recents: [['엄마', 'missed', '오늘 02:14', 31], ['한유진', 'out', '2025.11.01 03:58', 0]], voicemail: voicemails(ctx, 'seoha') },
      settings: { profile: '윤서하', rows: [['Wi-Fi', 'YONGIN_WIFI_5G'], ['Face ID 및 암호', '켜짐'], ['위치 서비스', '켜짐']] },
      camera: {}
    };
  },

  teacher(ctx) {
    const counselOpen = has(ctx, 'counsel');
    const rosterOpen = has(ctx, 'roster');
    const roster = (ctx.players || []).slice(0, 5).map((n) => [n, '야자실 잔류']).concat([['윤서하', '잔류 · 결석 처리 불가']]);
    return {
      mail: { items: [
        { id: 'rule', from: '행정실 최미경', title: '[공지] 야간 보안 셔터 비밀번호 체계 변경', when: '10월 28일', body: '선생님들께,\n야간 셔터 해제 절차가 아래처럼 바뀝니다.\n\n1단계: 개교 연도 4자리\n2단계: 과학실 칠판 코드 4자리 (과학부 협조)\n3단계: (개교연도 뒤 두 자리) + (2학년 8반 교실 번호)\n※ 교실 번호는 방송실 송출 주파수와 같게 맞춰 두었습니다.\n\n05:04 이후에는 아침까지 완전히 잠깁니다.', share: '담임 메일 "셔터 비밀번호 체계": 1단계 개교 연도 / 2단계 과학실 칠판 4자리 / 3단계 = 개교연도 뒤 두 자리 + 2-8 교실 번호(= 방송실 송출 주파수)' },
        { id: 'mom', from: '윤서하 어머니', title: 'Re: 서하 폰이 켜졌어요', when: '어제', body: '선생님, 서하 폰이 오늘 밤에 켜졌다고 통신사에서 연락이 왔어요. 위치가 학교라고요.\n1년 동안 꺼져 있던 폰이에요. 혹시 학교에 계시면…', share: '담임 메일 (서하 어머니): 1년 동안 꺼져 있던 서하 폰이 오늘 밤 학교에서 켜졌다' },
        { id: 'sch', from: '교무부', title: '야자 감독 일정 (11월)', when: '10월 25일', body: '11/1(새벽) 감독: 강도현 · 경비 연계: 박만석' }
      ] },
      eschool: { id: 'klass', klass: [['학급', '2학년 8반'], ['교실', '본관 1층 108호'], ['담임', '강도현'], ['인원', '28명 (1명 미확인)']], share: 'e-교무 학급 정보 · 2학년 8반 교실 = 본관 1층 108호',
        roster: rosterOpen ? { id: 'roster', rows: roster, share: 'e-교무 출석부: 잔류 6명 — ' + roster.map((r) => r[0]).join(', ') } : { locked: true, puzzle: 'roster', hint: '경비 순찰 경로 그대로 (6번)' } },
      notes: { items: [
        counselOpen ? { id: 'counsel', title: '상담 기록 — 윤서하', folder: '상담', when: '2025.10.28', body: '서하: "야자 끝나고 과학실에서 누가 자꾸 불러요. 칠판에 숫자를 써 놓고 가요. 8, 2, 6… 두 번째 숫자만 매번 지워져 있어요."\n\n"출석부에 이름이 하나 더 생겨요. 여섯 번째. 지워도 다시요."\n\n(메모) 3층 과학실 칠판 확인. 행정실이 개교 연도로 셔터 비번을 바꾼다 함. 머릿돌 사진 찍어 둘 것.', share: '담임 잠긴 메모 "상담 기록 — 윤서하": 과학실 칠판 8, ?, 2, 6 / 출석부에 여섯 번째 이름이 생긴다' }
          : { id: 'counsel', title: '상담 기록 — 윤서하', folder: '상담', locked: true, puzzle: 'counsel', hint: '학생 생일 (MMDD)' },
        { id: 'class', title: '과학 수업 준비', folder: '수업', when: '10.30', body: '3층 과학실 칠판 지우지 말 것 (누가 자꾸 숫자를 써 놓음)\n붉은 분필은 형광 분필이라 불 끄면 안 보임 — 빛 비추면 보임' , share: '담임 메모: 칠판의 붉은 분필은 형광 분필 — 불 끄면 안 보이고 빛을 비추면 보인다' }
      ] },
      photos: { items: [
        { id: 'flower', art: 'flower', title: '야자실', when: '어제 오후 9:10', where: '본관 3층 야자실', cap: '여섯 번째 책상 위 국화.', share: '담임 사진 · 야자실 여섯 번째 책상 위 국화' },
        { id: 'car', art: 'car', title: '내 차', when: '10월 2일', where: '교내 주차장', share: '담임 사진 · 차 번호 12가 3456' }
      ], hidden: null },
      files: { items: [
        { id: 'history', kind: 'pdf', name: '용인고_학교연혁.pdf', size: '182KB', pages: ['용인고등학교 연혁', '', '1984. 3. 5.   개교', '1987. 2.      제1회 졸업', '2003. 9.      본관 증축 (3층 과학실)', '2019. 3.      야간 보안 셔터 설치', '2025. 11. 1.  (기록 없음)'], share: '담임 파일 "학교연혁.pdf": 1984. 3. 5. 개교' },
        { id: 'dash', kind: 'video', name: '블랙박스/주차감시_1101_0404.mp4', size: '48MB', art: 'dash', dur: '0:10',
          caps: [[0, '', '(주차장 가로등 소리)'], [2, '', '(정문 쪽에 교복 입은 학생이 서 있다)'], [5, '', '(학생이 카메라 쪽으로 천천히 고개를 돌린다)'], [8, '', '(영상 끊김)']], share: '담임 블랙박스 04:04: 정문에 교복 입은 학생이 서서 카메라를 본다' }
      ] },
      calendar: { month: '2026년 11월', events: { 1: [['종일', '서하 1주기 · 야자실 국화', '#ff4a3d'], ['04:04', '야자 감독', '#8fb3d9']], 5: [['14:00', '학부모 상담', '#8fb3d9']] } },
      bank: { balance: '1,284,300원', rows: [['어제', '동래 꽃집 (국화)', '-30,000'], ['어제', '교내 주차 정산', '-0'], ['10.31', '편의점 (야자 간식)', '-12,400'], ['10.25', '급여', '+2,910,000']] },
      clock: { alarms: [['06:30', '출근', true], ['04:04', '(이름 없음)', true]], world: [['서울', '04:04'], ['런던', '19:04']] },
      sms: { threads: [
        { id: 'mk', name: '최미경 주무관', msgs: [M('them', '10.28', '16:02', '선생님 셔터 비번 바뀐 거 메일로 공지 드렸어요'), M('me', '10.28', '16:10', '확인했습니다. 교실 번호를 주파수랑 맞추셨다고요?'), M('them', '10.28', '16:11', '네 ㅎㅎ 방송부 애들이 108로 해 달라고 해서요')] },
        { id: 'guard', name: '경비 박만석', msgs: [M('them', '03:30', '03:30', '선생님 차 아직 주차장에 있던데 학교에 계세요?')] }
      ] },
      talk: { chats: [{ id: 'teachers', name: '2학년 담임방', msgs: [M('them', '10.31', '21:00', '오늘 야자 감독 강도현 쌤이시죠? 수고하세요'), M('me', '10.31', '21:02', '네. 1년 됐네요.')] }] },
      browser: { history: [['rumor', '용인고 야자실 04:04 괴담']] },
      calls: { recents: [['윤서하 어머니', 'in', '어제 21:02', 0], ['경비 박만석', 'missed', '03:31', 2]], voicemail: voicemails(ctx, 'teacher') },
      settings: { profile: '강도현', rows: [['Wi-Fi', '꺼짐'], ['모바일 데이터', 'SKT 5G'], ['Face ID 및 암호', '켜짐']] },
      weather: { place: '동래구', temp: '4°', desc: '맑음 · 새벽 안개', note: '일출 06:52' },
      maps: { days: [{ id: 'd1', label: '어제', map: 'city', route: [], stops: [['19:40', '동래 꽃집'], ['20:30', '용인고 주차장 — 이후 이동 없음']] }] }
    };
  },

  guard(ctx) {
    const cctvOpen = has(ctx, 'cctv');
    return {
      cctv: cctvOpen ? { cams: [
        { id: 'c_gate', name: 'CAM 01 · 정문', time: '04:01', art: 'cctv_gate', caps: [[0, '', '(정문 가로등)'], [3, '', '(아무도 없다)'], [6, '', '(…화면 오른쪽 끝에 교복 치마가 보였다가 사라진다)']], share: 'CCTV 정문 04:01: 아무도 없다가, 화면 끝에 교복 치마가 보였다 사라진다' },
        { id: 'c_hall', name: 'CAM 07 · 본관 3층 복도', time: '03:51', art: 'cctv_hall', creep: true, caps: [[0, '', '(복도 끝 과학실 문이 스스로 열린다)'], [3, '', '(교복 입은 학생이 들어간다 — 얼굴이 보이지 않는다)'], [7, '', '(학생이 멈춰서 카메라 쪽을 본다)']], share: 'CCTV 3층 복도 03:51: 과학실 문이 스스로 열리고 교복 입은 학생이 들어간다' },
        { id: 'c_lab', name: 'CAM 09 · 과학실', time: '03:52', art: 'cctv_lab', caps: [[0, '', '(어둠 속 칠판)'], [2, '', '(분필 소리 — 톡, 톡, 톡, 톡)'], [5, '', '(칠판은 여전히 비어 보인다. 붉은 글씨는 빛이 없으면 안 보인다)']], share: 'CCTV 과학실 03:52: 분필 소리 네 번, 칠판은 비어 보인다 (붉은 글씨는 빛을 비춰야 보임)' },
        { id: 'c_base', name: 'CAM 12 · 지하 기계실', time: '03:58', art: 'cctv_base', caps: [[0, '', '(차단기 패널)'], [2, '', '(레버가 하나씩 내려간다)'], [5, '', '(누군가 "여섯" 이라고 속삭인다)'], [8, '', '(화면 꺼짐)']], share: 'CCTV 지하 기계실 03:58: 차단기 레버가 하나씩 내려가고 "여섯"이라는 속삭임' }
      ] } : { locked: true, puzzle: 'cctv', requested: has(ctx, 'cctv_req') },
      walkie: { id: 'walkie', log: [['03:44', '본관 1층 교무실 이상 무'], ['03:51', '3층 과학실 불 켜짐… 올라가 봅니다'], ['03:58', '기계실… 차단기가 다 내려가 있…'], ['04:04', '(잡음) …이름… 불러 줘…']], share: '경비 무전 기록: 03:51 과학실 불 켜짐 / 03:58 기계실 차단기가 다 내려가 있음 / 04:04 "이름… 불러 줘"' },
      maps: { days: [{ id: 'patrol', label: '11월 1일 순찰', map: 'patrol', route: ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
        stops: [['03:40', '정문'], ['03:41', '본관 앞'], ['03:44', '1층 교무실'], ['03:47', '3층 계단'], ['03:49', '3층 복도'], ['03:51', '3층 과학실'], ['03:58', '지하 기계실 — 이후 기록 없음']],
        share: '경비 지도 · 11월 1일 순찰 경로: 정문 → 본관 앞 → 1층 교무실 → 3층 계단 → 3층 복도 → 3층 과학실 → 지하 기계실 (지도에 경로가 그려져 있음)' }] },
      notes: { items: [
        { id: 'breaker', title: '기계실 차단기 복구 순서 (미경씨)', folder: '메모', when: '10.30', body: '비상등 → 1층 → 3층 → 현관\n\n나머지(2층, 4층, 지하, 방송실)는 절대 올리지 말 것.\n다 올리면 셔터 패널이 리셋됨.\n원격으로는 Y-Secure 앱에서 (관리자만).', share: '경비 메모 "차단기 복구 순서": 비상등 · 1층 · 3층 · 현관만 / 2층·4층·지하·방송실은 올리지 말 것 / 원격은 Y-Secure(관리자)' },
        { id: 'diary', title: '근무 일지', folder: '메모', when: '1년 전', body: '2025.11.01 04:04\n3층 과학실에서 여학생 목소리. 올라가 보니 아무도 없음.\n야자실 출석부에 이름이 여섯 개. 감독 선생님은 다섯 명이라고 함.\n\n…그 뒤로 매년 이 날은 순찰을 23:40에 시작한다.', share: '경비 근무 일지 (1년 전): 야자실 출석부에 이름이 여섯 개, 감독은 다섯 명이라 함' }
      ] },
      sms: { threads: [
        { id: 'mikyung', name: '최미경 주무관', reply: true, msgs: [M('them', '10.30', '17:20', '아저씨 기계실 차단기 함부로 건드리시면 안 돼요!'), M('me', '10.30', '17:25', '알았어요 알았어. 근데 미경씨 고양이 두부는 잘 커요?'), M('them', '10.30', '17:26', '두부 요즘 살쪘어요 ㅋㅋ 아 그리고 Y-Secure 보안질문 답도 두부로 해놨어요'), M('them', '10.30', '17:27', '아저씨 이거 아무한테도 말하지 마세요!!')].concat(npcMsgs(ctx, 'guard/mikyung')) },
        { id: 'teacher', name: '강도현 선생님', msgs: [M('me', '03:30', '03:30', '선생님 차 아직 주차장에 있던데 학교에 계세요?')] }
      ] },
      photos: { items: [
        { id: 'gatep', art: 'gate', title: '정문', when: '어제 오후 11:40', where: '정문', share: '경비 사진 · 정문 야경' },
        { id: 'carp', art: 'car', title: '미출차 차량', when: '03:30', where: '교내 주차장', share: '경비 사진 · 미출차 차량 12가 3456' }
      ] },
      clock: { alarms: [['23:40', '순찰 시작', true], ['04:04', '순찰 종료', true]], world: [['서울', '04:04']] },
      weather: { place: '동래구', temp: '4°', desc: '맑음 · 새벽 안개', note: '일출 06:52' },
      calls: { recents: [['강도현 선생님', 'out', '03:31', 2], ['최미경 주무관', 'in', '어제', 0]], voicemail: voicemails(ctx, 'guard') },
      settings: { profile: '박만석', rows: [['모바일 데이터', 'KT LTE'], ['글자 크기', '크게'], ['Face ID 및 암호', '켜짐']] },
      browser: { history: [['rumor', '용인고 야자실 04:04 괴담']] },
      camera: {}
    };
  },

  yujin(ctx) {
    return {
      radio: { tuned: has(ctx, 'radio'), stations: [[89.1, '부산 교통방송', ['동래구 일대 새벽 안개 주의.']], [95.9, '음악 FM', ['♪ 새벽의 플레이리스트']], [103.1, '뉴스', ['…시각은 4시 4분입니다.']], [108.0, 'YONGIN BROADCAST', ['…아, 아. 테스트. 용인고 방송부.', '송출 위치: 2학년 8반 교실 스피커.', '…유진아. 첫 방송 다시 하자.', '(종소리가 거꾸로 울린다)']]] },
      voice: { items: [
        { id: 'rec', title: '통화 녹음 · 서하', folder: '통화 녹음', when: '2025.11.01 03:58', dur: '0:21', lines: [[0, '', '(숨소리, 복도를 뛰는 발소리)'], [3, '서하', '야… 여기 본관 3층 과학실인데 문이 안 열려…'], [8, '서하', '칠판 두 번째 숫자는 4야.'], [12, '서하', '그리고 아까 방송실에서 나온 주파수 번호는 108이었어…'], [17, '', '(멀리서 늘어진 종소리… 딩— 동—)'], [20, '', '(통화 끊김)']], share: '한유진 통화 녹음 (서하, 03:58): "칠판 두 번째 숫자는 4야. 그리고 아까 방송실에서 나온 주파수 번호는 108이었어…"' },
        { id: 'practice', title: '첫 방송 연습', folder: '음성 메모', when: '2025.11.01 04:00', dur: '0:08', lines: [[0, '유진', '안녕하세요, 용인고 방송부입니다.'], [3, '서하', '오늘은 특별히… 새벽 4시 4분에!'], [6, '', '(둘이 웃는 소리)']], share: '한유진 음성 메모 "첫 방송 연습"' }
      ] },
      notes: { items: [
        { id: 'cue', title: '방송부 큐신호표', folder: '방송부', when: '2025.03', scale: true, body: '종소리·음향 큐는 계이름을 숫자로 적는다.\n도=1  레=2  미=3  파=4  솔=5  라=6  시=7\n\n(막대 높이 = 음 높이)', share: '한유진 메모 "방송부 큐신호표": 도=1 레=2 미=3 파=4 솔=5 라=6 시=7' },
        { id: 'letter', title: '서하한테', folder: '메모', when: '2026.11.01 03:50', body: '서하야. 1년이야.\n너 그날 왜 과학실 갔어?\n나 아직도 그 종소리 들으면 숨이 막혀.\n방송실 주파수 아직 108로 맞춰 놨어. 네가 정한 거니까.', share: '한유진 메모 "서하한테": 방송실 주파수 아직 108로 맞춰 놨어' }
      ] },
      talk: { chats: [
        { id: 'seoha', name: '서하 ♡', reply: true, msgs: [M('me', '2025.10.31', '21:58', '오늘 방송실 들를 거야?'), M('them', '2025.10.31', '21:59', '응 큐시트만 두고 갈게'), M('me', '2025.10.31', '22:01', '넌 진짜 종소리 싫어하면서 방송부는 왜 함 ㅋㅋ'), M('them', '2025.10.31', '22:02', '종소리 말고. 야자 끝나고 한 번 더 울리는 그거. 그게 제일 싫어'), M('them', '2025.10.31', '22:03', '그 소리 들으면 누가 내 이름 부르는 것 같아'), M('me', '2026.11.01', '03:58', '서하야 1년이야. 아직도 네 번호로 보내'), M('them', '2026.11.01', '04:04', '유진아 방송실 와')].concat(npcMsgs(ctx, 'yujin/seoha')),
          share: '한유진 톡 (서하 ♡): 서하 "종소리 말고. 야자 끝나고 한 번 더 울리는 그거. 그게 제일 싫어"' }
      ] },
      photos: { items: [
        { id: 'onair', art: 'onair', title: '방송실', when: '2025.10.31', where: '본관 2층 방송실', share: '한유진 사진 · 방송실 ON AIR' },
        { id: 'cue_p', art: 'cuesheet', title: '큐시트', when: '2025.10.31', where: '방송실', cap: '"04:04 첫 방송 · FM 108.0 · 2-8 교실 스피커"', share: '한유진 사진 · 큐시트: "04:04 첫 방송 · FM 108.0 · 2-8 교실 스피커"' }
      ] },
      snap: { handle: 'yujin_onair', name: '한유진', bio: '용인고 방송부장 · 서하야 보고 싶어', posts: ['onair', 'selfie', 'cuesheet'] },
      calendar: { month: '2026년 11월', events: { 1: [['04:04', '첫 방송 1주년', '#e0a23b']] } },
      clock: { alarms: [['23:40', '경비 아저씨 순찰 전에 방송실 불 끄기', true], ['04:04', '첫 방송', true]], world: [['서울', '04:04']] },
      calls: { recents: [['서하 ♡', 'in', '2025.11.01 03:58', 0]], voicemail: voicemails(ctx, 'yujin') },
      sms: { threads: [{ id: 'mom', name: '엄마', msgs: [M('them', '어제', '23:10', '유진아 오늘도 학교 가는 거 아니지?')] }] },
      settings: { profile: '한유진', rows: [['Wi-Fi', 'YONGIN_WIFI_5G'], ['Face ID 및 암호', '패턴']] },
      browser: { history: [['fm', 'FM 송출 주파수 범위'], ['bell', '학교 종 계이름']] }
    };
  },

  admin(ctx) {
    const sqDone = has(ctx, 'ysq'), pwDone = has(ctx, 'yspw'), powerOn = has(ctx, 'power');
    const cctvCode = ctx.secret && ctx.secret.cctv;
    const safeMsgs = [M('them', '10.12', '09:01', '[세이프캠] 관리자 정기 점검 완료')];
    if (has(ctx, 'cctv_req') && cctvCode) safeMsgs.push(M('them', '04:04', '04:04', '[세이프캠] 관리자 인증번호 [' + cctvCode + ']를 입력하세요. 타인에게 절대 알려주지 마세요.'));
    return {
      ysecure: {
        stage: !sqDone ? 'login' : !pwDone ? 'newpw' : 'dash',
        question: '처음 키운 반려동물 이름은?',
        dash: pwDone ? {
          id: 'ysecure',
          shutter: '잠김 · 05:04 완전 잠금',
          power: powerOn ? '복구됨 · 현관 보안 패널 켜짐' : '지하 기계실 차단기 꺼짐 (03:58)',
          powerOn,
          buttons: ['비상등', '1층', '2층', '3층', '4층', '지하', '현관', '방송실'],
          log: [['03:51', '본관 3층 과학실', '미등록 카드 · Y.S.H'], ['03:58', '지하 기계실', '차단기 수동 OFF'], ['04:04', '본관 3층 야자실', '착석 감지 6/6']],
          rules: '1단계 개교 연도 · 2단계 과학실 칠판 코드 · 3단계 (개교연도 뒤 두 자리) + (2-8 교실 번호 = 방송실 주파수)',
          share: 'Y-Secure 출입 기록: 03:51 과학실 미등록 카드 Y.S.H / 03:58 기계실 차단기 수동 OFF / 04:04 야자실 착석 6/6'
        } : null
      },
      sms: { threads: [
        { id: 'safecam', name: '세이프캠', msgs: safeMsgs },
        { id: 'guard', name: '경비 박만석', reply: true, msgs: [M('them', '03:52', '03:52', '미경씨 3층 과학실 불이 또 켜졌어요'), M('them', '03:58', '03:58', '기계실 차단기가 다 내려가 있어요… 내가 안 했어요')].concat(npcMsgs(ctx, 'admin/guard')) },
        { id: 'teacher', name: '강도현 선생님', msgs: [M('them', '10.28', '16:10', '확인했습니다. 교실 번호를 주파수랑 맞추셨다고요?'), M('me', '10.28', '16:11', '네 ㅎㅎ 방송부 애들이 108로 해 달라고 해서요')] }
      ] },
      mail: { items: [
        { id: 'ys90', from: 'Y-Secure', title: '[Y-Secure] 관리자 비밀번호 90일 경과', when: '10.20', body: '관리자 비밀번호를 잊으셨다면 로그인 화면의 "비밀번호 찾기"에서 보안 질문으로 재설정할 수 있습니다.' },
        { id: 'rule2', from: '나 (보낸 메일)', title: '[공지] 야간 보안 셔터 비밀번호 체계 변경', when: '10.28', body: '1단계 개교 연도 / 2단계 과학실 칠판 코드 / 3단계 (개교연도 뒤 두 자리) + (2-8 교실 번호)\n교실 번호 = 방송실 송출 주파수', share: '행정실 보낸 메일 "셔터 비밀번호 체계": 3단계 = 개교연도 뒤 두 자리 + 2-8 교실 번호(= 방송실 송출 주파수)' }
      ] },
      shop: { orders: [['10.29', '손전등용 AA 건전지 8개', '배송 완료'], ['10.31', '국화 한 다발 (배송지: 용인고 본관 3층)', '배송 완료 · 받는 사람: 윤서하'], ['10.31', '고양이 사료 (두부)', '배송 중']] },
      photos: { items: [
        { id: 'catp', art: 'cat', title: '두부', when: '10.30', where: '집', cap: '목걸이 이름표: 두부', share: '최미경 사진 · 고양이 두부 (목걸이 이름표)' },
        { id: 'panel', art: 'panel', title: '현관 보안 패널', when: '2019.03', where: '중앙 현관', share: '최미경 사진 · 중앙 현관 보안 패널' }
      ] },
      notes: { items: [
        { id: 'admin1', title: '보안 메모', folder: '메모', when: '10.30', body: '세이프캠 인증번호는 내 폰으로 옴 (관리자).\n원격 차단기 복구는 Y-Secure에서.\n방송실 패턴키 ㄱ자 유지.', share: '최미경 메모: 세이프캠 인증번호는 관리자(최미경) 폰으로 옴 / 원격 차단기 복구는 Y-Secure' }
      ] },
      calendar: { month: '2026년 11월', events: { 1: [['05:04', '셔터 완전 잠금', '#ff4a3d']], 3: [['10:00', '보안 점검', '#9fd3c7']] } },
      clock: { alarms: [['07:00', '두부 밥', true]], world: [['서울', '04:04']] },
      calls: { recents: [['경비 박만석', 'out', '어제', 0]], voicemail: voicemails(ctx, 'admin') },
      settings: { profile: '최미경', rows: [['모바일 데이터', 'LG U+ 5G'], ['Face ID 및 암호', '켜짐']] },
      weather: { place: '동래구', temp: '4°', desc: '맑음 · 새벽 안개', note: '일출 06:52' },
      browser: { history: [['rumor', '용인고 야자실 04:04 괴담']] }
    };
  }
};

module.exports = { PHONES, PHONE_META, PUZZLES, PUZZLE_ORDER, CALLS, GHOST_LINES, PA_LINES, NPC, BROWSER_PAGES, buildPhone };
