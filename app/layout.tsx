import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/geist/wght.css'
import '@fontsource/cal-sans/400.css'
import './globals.css'
import Navigation, { SiteFooter } from '../components/Navigation'
import { LanguageProvider } from '../contexts/LanguageContext'
import { DisclaimerProvider } from '../contexts/DisclaimerContext'
import { CompareBasketProvider } from '../contexts/CompareBasketContext'
import { ToastProvider } from '../contexts/ToastContext'
import GlassSetup from '../components/ui/GlassSetup'
import { Divider } from '../components/ui/Frame'
import { MotionProvider, PageMotion } from '../components/ui/Motion'
import { LookupProvider } from '../contexts/LookupContext'
import { PlanProvider } from '../contexts/PlanContext'
import { ProfileProvider } from '../components/UniversityProfile'
import PwaSetup from '../components/PwaSetup'
import { assetPath } from '../lib/utils'
import DynamicLayout from '../components/DynamicLayout'

export const metadata: Metadata = {
  title: '上海高考志愿分析',
  description: '上海高考本科普通批历年投档位次查询与院校对比：按位次匹配专业组、选科过滤、招生计划与组内专业。',
  keywords: '上海高考, 志愿填报, 投档线, 位次, 专业组, gaokao, Shanghai',
  applicationName: '上海高考志愿分析',
  manifest: assetPath('/manifest.webmanifest'),
  appleWebApp: { capable: true, title: '高考志愿', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  openGraph: {
    title: '上海高考志愿分析',
    description: 'Compare historical Shanghai admission ranks and cutoff scores for universities and major groups.',
    type: 'website',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#fbfbfc',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <GlassSetup />
        <PwaSetup />
        <LanguageProvider>
          <ToastProvider>
          <DisclaimerProvider>
            <CompareBasketProvider>
              <LookupProvider>
                <PlanProvider>
                <MotionProvider>
                  <ProfileProvider>
                    <DynamicLayout>
                      <Navigation />
                      <div className="frame">
                        <PageMotion>{children}</PageMotion>
                        <Divider />
                        <SiteFooter />
                      </div>
                    </DynamicLayout>
                  </ProfileProvider>
                </MotionProvider>
                </PlanProvider>
              </LookupProvider>
            </CompareBasketProvider>
          </DisclaimerProvider>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
