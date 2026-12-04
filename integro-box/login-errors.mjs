export const unavailable='O servidor de acesso está demorando para responder. Aguarde um momento e tente novamente.';
export function temporary(error,status=error?.status){
  return status===0 || status===408 || status>=500 ||
    ['request_timeout','unexpected_failure','57014','PGRST000','PGRST001','PGRST002','PGRST003'].includes(error?.code) ||
    /fetch failed|failed to fetch|networkerror|failed to connect|deadline exceeded|timed? ?out|load failed/i.test(error?.message||'');
}
const denied = 'Esta conta não tem acesso ao Integro Box. Entre em contato com o Instituto.';
const authMessages = {
  email_address_invalid: 'Use um endereço de e-mail válido.',
  weak_password: 'Escolha uma senha mais forte, com pelo menos 8 caracteres.',
  user_already_exists: 'Este e-mail já está cadastrado. Entre na sua conta ou recupere sua senha.',
  email_exists: 'Este e-mail já está cadastrado. Entre na sua conta ou recupere sua senha.',
  same_password: 'Escolha uma senha diferente da atual.',
  otp_expired: 'Este link expirou ou já foi usado. Solicite um novo link.'
};
export function loginMessage(error,status){
  if(temporary(error,status))return unavailable;
  if(error?.status===429||/rate limit/i.test(error?.message))return 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.';
  if(error?.code==='invalid_credentials'||/Invalid login/i.test(error?.message))return 'E-mail/login ou senha incorretos. Confira e tente novamente.';
  if(error?.code==='email_not_confirmed'||/email_confirmation_required|Email not confirmed/i.test(error?.message))
    return 'Confirme seu e-mail pelo link recebido antes de entrar.';
  if(error?.message===unavailable)return unavailable;
  if(error?.message===denied||/box_access_denied/i.test(error?.message))return denied;
  return Object.hasOwn(authMessages,error?.code)?authMessages[error.code]:'Não foi possível concluir. Tente novamente.';
}
