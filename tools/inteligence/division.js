// The physics extension assigns \div to divergence. Keep vector calculus
// under its unambiguous command, even when reading older conversations.
export function divisionSigns(text){
 return text.replace(/\\+(?:div|divisionsymbol)\b/g,(cmd,i,s)=>{
  const before=s.slice(0,i).trimEnd(),after=s.slice(i+cmd.length)
  if(cmd.endsWith('div')&&!/[\p{L}\d})\]]$/u.test(before)&&/^\s*(?:\\(?:vec|vb|mathbf|boldsymbol|overrightarrow)\b|[A-Z]\b)/.test(after))return '\\divergence'
  return '÷'
 }).replace(/(?<=\d)[ \t]+(?:\/|∶|:|\\colon)[ \t]+(?=[+-]?\d)/g,' ÷ ')
}
