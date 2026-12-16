
import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import AuthModal from './components/auth/AuthModal'

import Header from './components/Header'
import Hero from './components/Hero'
import HomePage from './components/HomePage'
import Footer from './components/Footer'

import FoodDetailPage from './pages/FoodDetailPage'
import RestaurantDetailPage from './pages/RestaurantDetailPage'
import RegionFoodsPage from './pages/RegionFoodsPage'
import TopRecommendationsPage from './pages/TopRecommendationsPage'
import AboutPage from './pages/AboutPage'

import MapFoodPage from './pages/map/MapFoodPage'
import CommunityRecommendationsPage from './pages/Community/CommunityRecommendationsPage'
import AIRecommendationPage from './pages/AI/AIRecommendationPage'
import ChatbotWidget from './components/AI/ChatbotWidget'

import AdminLayout from './components/admin/AdminLayout'
import DashboardPage from './pages/admin/DashboardPage'
import AdminFoodsPage from './pages/admin/foods/AdminFoodsPage'
import CategoriesPage from './pages/admin/categories/CategoriesPage'
import ProvincesPage from './pages/admin/provinces/ProvincesPage'
import RestaurantsPage from './pages/admin/restaurants/RestaurantsPage'
import SubmissionsPage from './pages/admin/submissions/SubmissionsPage'
import ReviewsPage from './pages/admin/reviews/ReviewsPage'
import UsersPage from './pages/admin/users/UsersPage'

import './assets/foodtrip.css'

// TỰ ĐỘNG CUỘN VỀ ĐẦU TRANG KHI CHUYỂN ROUTE
function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant'
    })
  }, [pathname])

  return null
}

function Home() {
  return (
    <>
      <Header />
      <Hero />
      <HomePage />
      <Footer />
    </>
  )
}

function FoodDetail() {
  return (
    <>
      <Header />
      <FoodDetailPage />
      <Footer />
    </>
  )
}

function RestaurantDetail() {
  return (
    <>
      <Header />
      <RestaurantDetailPage />
      <Footer />
    </>
  )
}

function RegionFoods() {
  return (
    <>
      <Header />
      <RegionFoodsPage />
      <Footer />
    </>
  )
}

function About() {
  return (
    <>
      <Header />
      <AboutPage />
      <Footer />
    </>
  )
}

function TopRecommendations() {
  return (
    <>
      <Header />
      <TopRecommendationsPage />
      <Footer />
    </>
  )
}

function MapFood() {
  return (
    <>
      <Header />
      <MapFoodPage />
      <Footer />
    </>
  )
}

function AIRecommendation() {
  return (
    <>
      <Header />
      <AIRecommendationPage />
      <Footer />
    </>
  )
}

function CommunityRecommendations() {
  return (
    <>
      <Header />
      <CommunityRecommendationsPage />
      <Footer />
    </>
  )
}

function AppRoutes() {
  const { authLoading } = useAuth()
  const location = useLocation()

  const isAdminPage = location.pathname.startsWith('/admin')

  if (authLoading) {
    return (
      <div className="auth-page-loading">
        <div className="auth-loading-spinner"></div>
        <p>Đang tải FoodTrip...</p>
      </div>
    )
  }

  return (
    <>
      <ScrollToTop />

      <AuthModal />

      {!isAdminPage && <ChatbotWidget />}

      <Routes>
        <Route path="/" element={<Home />} />

        <Route
          path="/cong-dong-de-cu"
          element={<CommunityRecommendations />}
        />

        <Route
          path="/mon-an/:slug"
          element={<FoodDetail />}
        />

        <Route path="/ve-chung-toi" element={<About />} />

        <Route
          path="/nha-hang/:id"
          element={<RestaurantDetail />}
        />

        <Route
          path="/ban-do-mon-ngon"
          element={<MapFood />}
        />

        <Route
          path="/top-de-cu"
          element={<TopRecommendations />}
        />

        <Route
          path="/dac-san/:region"
          element={<RegionFoods />}
        />

        <Route
          path="/ai-goi-y"
          element={<AIRecommendation />}
        />

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="foods" element={<AdminFoodsPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="provinces" element={<ProvincesPage />} />
          <Route path="restaurants" element={<RestaurantsPage />} />
          <Route path="submissions" element={<SubmissionsPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="users" element={<UsersPage />} />
        </Route>
      </Routes>
    </>
  )
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}

export default App
