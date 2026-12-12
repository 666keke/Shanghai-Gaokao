import HomePageClient from './HomePageClient'

// Data loads on the client (shared, cached), so the HTML no longer embeds the 3 MB dataset.
export default function HomePage() {
  return <HomePageClient />
}
