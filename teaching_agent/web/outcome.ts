import type {Row} from './surface'

const confirmation:Record<string,string>={
  annotate:'课页标注已更新',demonstrate:'演示已更新',
  diagram:'图已更新',plot:'图表已更新',board:'板书已更新',navigate:'课页已切换',multiple:'已完成的操作已保留',
}
const reasons:Record<string,string>={
  invalid_drawings:'本章图例有误，其他绘图仍可用。请在备课页检查。',
  unconfigured:'请右键点击托盘里的书本图标，配置 DeepSeek API Key。',
  connection:'连接中断，请稍后再试。',
  empty:'这次没有收到文字回复。',
  provider_401:'DeepSeek 密钥未通过验证。',
  provider_402:'DeepSeek 账户余额不足。',
  provider_429:'请求太密集，请稍后再试。',
  output_length:'这次讲解达到了模型的输出上限。',
  incomplete_stream:'讲解在接收时中断了。',
  malformed_stream:'收到的讲解内容格式有误。',
  content_filter:'模型服务没有返回完整回复。',
  incomplete_call:'未收到完整的操作指令。',
  invalid_call:'老师的操作指令格式有误。',
  conflicting_call:'两条操作指令发生冲突，后一步未执行。',
  invalid_reply:'没有收到有效的老师回复。',
  provider_stream:'模型服务中断了回复。',
  disconnected:'课堂连接断开，正在重连…',
  offline:'暂时连不上课堂，请检查启动窗口。',
}
const provider='模型服务暂时不可用。'
const unknown='这次讲解遇到了问题。'
const noText='还没有收到文字讲解。'
const interrupted='后续讲解中断了。'
const retained='已收到的讲解保留在回看中。'

export function failure(fault:string){
  return reasons[fault] || (fault.startsWith('provider_')?provider:unknown)
}

export function outcome(row:Pick<Row,'fault'|'confirmed'|'answer'>){
  const confirmed=row.confirmed && confirmation[row.confirmed]
  if(confirmed){
    const detail=row.fault==='empty'?noText:interrupted
    return confirmed+'，'+detail
  }
  const cause=failure(row.fault||'')
  return row.answer?cause+retained:cause
}
