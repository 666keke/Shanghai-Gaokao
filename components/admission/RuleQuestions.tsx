'use client'

import { GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger } from '@/components/liquid-glass/glass-accordion'

const questions = [
  {
    value: 'last-year',
    question: '超过去年的最低位次，就能录取吗？',
    answer: <p>不能。招生计划、专业组构成和考生选择都会变化。往年位次只能作为参考，对比多年数据时，也要核对选科要求和组内专业。</p>,
  },
  {
    value: 'tie',
    question: '同分时，谁先投档？',
    answer: (
      <>
        <p>依次比较：语文与数学总分；语文或数学单科最高分；外语成绩；选考科目最高分；选考科目次高分；志愿顺序。前一项相同才比较下一项，志愿顺序也相同的同分同位考生同时投档。</p>
        <p>一分一段表中的位次不能完整反映这套排序。</p>
      </>
    ),
  },
  {
    value: 'rejected',
    question: '退档后，会投到下一个志愿吗？',
    answer: <p>本轮不会再检索后续志愿。2026年上海本科普通批次录取后有两次征求志愿，符合条件的未录取考生需要重新填报。第二次实行降分录取政策，是否同意降分由高校决定。资格、缺额计划和时间以考试院当次公告为准。</p>,
  },
]

/** The questions, as glass tiles. All open at first: this page is read, not clicked through. */
export default function RuleQuestions() {
  return (
    <GlassAccordion variant="tiles" multiple hiddenUntilFound defaultValue={questions.map((q) => q.value)} className="w-full!">
      {questions.map((q) => (
        <GlassAccordionItem key={q.value} value={q.value}>
          <GlassAccordionTrigger>{q.question}</GlassAccordionTrigger>
          <GlassAccordionContent>{q.answer}</GlassAccordionContent>
        </GlassAccordionItem>
      ))}
    </GlassAccordion>
  )
}
