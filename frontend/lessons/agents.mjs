// 本章的编辑稿。页面的语义编号只随知识本身改变，不依赖页码或当前排版。
export const spreads={
  k07:{
    title:'上下文',term:'Context',
    definition:'上下文是模型在本轮生成回答时，能够直接读取的输入信息。',
    key:'直接读取',keyId:'read',art:'folder',labels:['任务','规则','证据'],
    steps:[['lookup','从知识库检索'],['return','返回相关段落'],['supply','送入本轮请求']],
    explain:[
      ['messages','本轮能读到什么？','系统提示词写明规则，工具定义列出能做的事，用户消息带来目标。模型回复和工具执行结果也可以留在消息历史里，供下一轮读取。','系统提示词|工具定义|用户消息|模型回复|工具执行结果|消息历史'],
      ['retrieve','从手册到上下文','店铺手册保存在知识库里。检索工具找出与问题相关的段落，系统把原文和出处放入这次请求。此时，模型才读得到那条具体规定。','知识库|检索工具|相关的段落|这次请求'],
    ],
    example:[
      ['exchange','请求和结果差在哪里？','第一轮，模型收到四笔收入和换汇工具的说明。第二轮，输入中多了三笔换算后的美元金额。只保留“我查过汇率”这句话，模型还能算出总数吗？','工具的说明|换算后的美元金额|我查过汇率'],
      ['receipt','找到能用的数字','工具定义说明可以换汇。调用记录表明助手提交了 210 万欧元。只有匹配的回执，才能告诉它这次换回了 2,282,608.70 美元。','工具定义|调用记录|回执|2,282,608.70 美元'],
      ['history','每轮都带上历史，要读多少？','每轮新增一段等长的消息。忽略固定的开头，假设模型每次都从第一段读起。拖动轮数，看看累计要读几段。','每轮新增|累计',{widget:'history'}],
    ]
  }
}

export const diagrams={
  'f1-1':[['loop.model','模型'],['loop.request','发出请求'],['loop.harness','调度请求'],['loop.environment','检索服务'],['loop.observation','返回观测'],['loop.context','下一轮上下文']],
  'f1-2':[['learn.context','上下文适应'],['learn.artifact','外部产物'],['learn.weights','参数更新']],
  'f1-3':[['exp.full','完整输入'],['exp.result','移除工具结果'],['ctx.call','调用记录'],['exp.def','移除工具定义'],['exp.history','移除全部历史'],['exp.reason','移除历史推理'],['ctx.def','工具定义',false],['ctx.result','工具结果',false]],
  'f1-4':[['fx.q1','第一季度原值'],['fx.q2','第二季度的欧元'],['fx.q3','第三季度的英镑',false],['fx.q4','第四季度的日元',false],['fx.eur','欧元换汇回执'],['fx.gbp','英镑换汇回执',false],['fx.jpy','日元换汇回执',false],['react.round1','第一轮换汇'],['react.round2','第二轮汇总',false],['fx.sum','全年合计'],['fx.mean','季度平均'],['react.round3','第三轮回答',false],['react.receipt','计算回执']],
  'f1-5':[['host.client','客户端循环'],['host.service','服务端托管']],
  'f1-6':[['flow.budget','检查预算'],['flow.agent','模型决策'],['flow.verify','验收交付物']],
  'f1-7':[['flow.hybrid','混合工作流',false]]
}
