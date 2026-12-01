/** 화면의 폼이 호출하는 동작. 회원 모드에서는 서버 액션이, 게스트 모드에서는 localStorage 동작이 들어온다. */
export type FormAction = (formData: FormData) => void | Promise<void>;
