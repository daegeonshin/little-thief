// Firebase 연결 정보 (docs/firebase-setup.md 순서대로 만든 프로젝트, 26.12.20)
// apiKey는 비밀번호가 아니라 프로젝트 이름표라서 공개 저장소에 올려도 됩니다.
// 실제 보호는 database.rules.json(보안 규칙)과 익명 로그인이 합니다.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAeK9e-KIxKZzXmFrQ0N2KWvftnJh4PEk4',
  authDomain: 'little-thief-686e2.firebaseapp.com',
  databaseURL: 'https://little-thief-686e2-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'little-thief-686e2',
  messagingSenderId: '428269322534', // 폰 알림(FCM)에 필요한 프로젝트 번호
  appId: '1:428269322534:web:bc82d78183543e04ff01e7',
};
