import type { Metadata } from 'next'
import DataPreload from '../../components/DataPreload'

export const metadata: Metadata = {
  title: '志愿表｜上海高考志愿分析',
  description: '按上海本科普通批次样表整理 24 个院校专业组志愿，自动检查冲稳保梯度、排序、选科要求与专业调剂。',
}

export default function PlanLayout({ children }: { children: React.ReactNode }) {
  return <><DataPreload />{children}</>
}
