
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import './FoodDetailPage.css'
import API_BASE_URL from '../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/'
const PLACEHOLDER_IMAGE = '/assets/images/food-placeholder.jpg'


function getImageUrl(image) {
  if (!image) return PLACEHOLDER_IMAGE

  if (image.startsWith('http://') || image.startsWith('https://') || image.startsWith('data:')) {
    return image
  }

  const cleanImage = image.replace(/^\/+/, '')

  if (cleanImage.startsWith('uploads/')) {
    return IMAGE_BASE + cleanImage
  }

  return IMAGE_BASE + 'uploads/foods/' + cleanImage
}


function formatPrice(price) {
  if (price === null || price === undefined || price === '') {
    return null
  }

  const number = Number(price)

  if (!Number.isFinite(number)) return null

  return number.toLocaleString('vi-VN') + ' đ'
}

function formatFoodPrice(food) {
  const min = formatPrice(food.price_min)
  const max = formatPrice(food.price_max)

  if (min && max) {
    if (Number(food.price_min) === Number(food.price_max)) {
      return min
    }

    return `${min} – ${max}`
  }

  if (min) return `Từ ${min}`
  if (max) return `Đến ${max}`

  return 'Chưa cập nhật'
}

function hasValidLocation(restaurant) {
  const lat = Number(restaurant.latitude)
  const lng = Number(restaurant.longitude)

  return (
    restaurant.latitude !== null &&
    restaurant.longitude !== null &&
    restaurant.latitude !== '' &&
    restaurant.longitude !== '' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    (lat !== 0 || lng !== 0)
  )
}

function getMapUrl(restaurant) {
  if (hasValidLocation(restaurant)) {
    return `https://www.google.com/maps?q=${restaurant.latitude},${restaurant.longitude}&output=embed`
  }

  const address = encodeURIComponent(
    `${restaurant.address || ''} ${restaurant.name || ''}`
  )

  return `https://www.google.com/maps?q=${address}&output=embed`
}

function getDirectionsUrl(restaurant) {
  if (hasValidLocation(restaurant)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${restaurant.latitude},${restaurant.longitude}`
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${restaurant.name || ''} ${restaurant.address || ''}`
  )}`
}

function RestaurantCard({ restaurant }) {
  const hasLocation = hasValidLocation(restaurant)
  const restaurantPrice = formatPrice(restaurant.price)

  return (
    <article className="food-detail-restaurant-card">
      <div className="food-detail-restaurant-info">
        <div className="food-detail-restaurant-heading">
          <div>
            <span className="food-detail-restaurant-label">
              ĐỊA ĐIỂM THƯỞNG THỨC
            </span>

            <h3>{restaurant.name}</h3>
          </div>
        </div>

        <div className="food-detail-restaurant-meta">
          <p>
            <span>📍</span>
            {restaurant.address || 'Chưa cập nhật địa chỉ'}
          </p>

          {restaurant.phone && (
            <p>
              <span>☎</span>
              {restaurant.phone}
            </p>
          )}

          <p>
            <span>₫</span>
            Giá tại quán: {restaurantPrice || 'Chưa cập nhật'}
          </p>
        </div>

        {restaurant.description && (
          <p className="food-detail-restaurant-description">
            {restaurant.description}
          </p>
        )}

        <div className="food-detail-restaurant-actions">
          <Link
            to={`/nha-hang/${restaurant.id}`}
            className="food-detail-restaurant-detail-button"
          >
            Xem chi tiết quán <span>→</span>
          </Link>

          <a
            href={getDirectionsUrl(restaurant)}
            target="_blank"
            rel="noreferrer"
            className="food-detail-directions-button"
          >
            Chỉ đường
          </a>
        </div>
      </div>


<div className="food-detail-restaurant-map">
    {hasLocation || restaurant.address ? (
        <iframe
            title={`Bản đồ ${restaurant.name}`}
            src={getMapUrl(restaurant)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
        />
    ) : (
        <div className="food-detail-map-placeholder">
            <span>📍</span>
            <p>Vị trí bản đồ đang được cập nhật</p>
            <small>
                {restaurant.name}
            </small>
        </div>
    )}
</div>

    </article>
  )
}

function FoodDetailPage() {
  const { slug } = useParams()

  const [food, setFood] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadFood() {
      try {
        setLoading(true)
        setError('')
        setFood(null)

        const response = await fetch(`${API}/foods.php`, {
          method: 'GET',
          credentials: 'include',
          headers: {
            Accept: 'application/json'
          },
          signal: controller.signal
        })

        if (!response.ok) {
          throw new Error(`Không thể tải dữ liệu (HTTP ${response.status}).`)
        }

        const result = await response.json()

        if (result.success === false) {
          throw new Error(result.message || 'Không thể tải thông tin món ăn.')
        }

        const foods = Array.isArray(result.data)
          ? result.data
          : Array.isArray(result.data?.foods)
            ? result.data.foods
            : []

        const currentFood = foods.find(
          item => String(item.slug).trim() === String(slug).trim()
        )

        if (!currentFood) {
          throw new Error('Không tìm thấy món ăn này.')
        }

        setFood(currentFood)
      } catch (err) {
        if (err.name === 'AbortError') return

        console.error('Food detail error:', err)
        setError(err.message || 'Đã xảy ra lỗi khi tải món ăn.')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadFood()

    return () => controller.abort()
  }, [slug])

  if (loading) {
    return (
      <main className="food-detail-page">
        <div className="food-detail-loading">
          <div className="food-detail-spinner" />
          <p>Đang tải thông tin món ăn...</p>
        </div>
      </main>
    )
  }

  if (error || !food) {
    return (
      <main className="food-detail-page">
        <div className="food-detail-error">
          <h2>Không tìm thấy món ăn</h2>
          <p>{error || 'Món ăn không tồn tại hoặc đã bị ẩn.'}</p>
          <Link to="/">Quay về trang chủ</Link>
        </div>
      </main>
    )
  }

  const restaurants = Array.isArray(food.restaurants)
    ? food.restaurants
    : []

  const ingredients = Array.isArray(food.ingredients)
    ? food.ingredients
    : typeof food.ingredients === 'string'
      ? food.ingredients
          .split(/[,;\n]/)
          .map(item => item.trim())
          .filter(Boolean)
      : []

  return (
    <main className="food-detail-page">
      <div className="food-detail-container">

        {/* BREADCRUMB */}
        <div className="food-detail-breadcrumb">
          <Link to="/">Trang chủ</Link>
          <span>/</span>
          <span>Đặc sản</span>
          <span>/</span>
          <strong>{food.name}</strong>
        </div>

        {/* HERO */}
        <section className="food-detail-hero">
          <div className="food-detail-hero-image">
            <img
              src={getImageUrl(food.image)}
              alt={food.name}
              onError={event => {
                event.currentTarget.onerror = null
                event.currentTarget.src = PLACEHOLDER_IMAGE
              }}
            />
          </div>

          <div className="food-detail-hero-content">
            <span className="food-detail-eyebrow">
              KHÁM PHÁ ẨM THỰC VIỆT NAM
            </span>

            <h1>{food.name}</h1>

            <p className="food-detail-location">
              📍 {food.province_name || food.province || 'Đặc sản Việt Nam'}
            </p>

            <p className="food-detail-hero-description">
              {food.description ||
                `Khám phá hương vị đặc trưng của ${food.name} và những địa điểm thưởng thức nổi bật.`}
            </p>

            <div className="food-detail-hero-stats">
              <div>
                <strong>{restaurants.length}</strong>
                <span>Địa điểm phục vụ</span>
              </div>

              {food.category_name && (
                <div>
                  <strong>{food.category_name}</strong>
                  <span>Danh mục</span>
                </div>
              )}
            </div>

            <div className="food-detail-price">
              <span>GIÁ THAM KHẢO</span>
              <strong>{formatFoodPrice(food)}</strong>
            </div>

            <a
              href="#food-restaurants"
              className="food-detail-explore-button"
            >
              Khám phá quán ăn <span>↓</span>
            </a>
          </div>
        </section>

        {/* INTRODUCTION */}
        <section className="food-detail-about">
          <div className="food-detail-section-heading">
            <span>VỀ MÓN ĂN</span>
            <h2>Câu chuyện hương vị</h2>
          </div>

          <p>
            {food.description ||
              `${food.name} là một món ăn mang nét đặc trưng của ẩm thực địa phương. Hãy khám phá những địa điểm phục vụ món ăn này để tìm cho mình trải nghiệm phù hợp.`}
          </p>
        </section>

        {/* INGREDIENTS */}
        {ingredients.length > 0 && (
          <section className="food-detail-ingredients">
            <div className="food-detail-section-heading">
              <span>NGUYÊN LIỆU</span>
              <h2>Hương vị làm nên món ăn</h2>
            </div>

            <div className="food-detail-ingredient-list">
              {ingredients.map((ingredient, index) => (
                <div
                  className="food-detail-ingredient-item"
                  key={`${ingredient}-${index}`}
                >
                  <span>✓</span>
                  {ingredient}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* RESTAURANTS */}
        <section
          className="food-detail-restaurants"
          id="food-restaurants"
        >
          <div className="food-detail-section-heading">
            <span>ĐỊA ĐIỂM THƯỞNG THỨC</span>
            <h2>Ăn {food.name} ở đâu?</h2>
            <p>
              Những nhà hàng đang phục vụ món ăn này được giới thiệu trên FoodTrip.
            </p>
          </div>

          {restaurants.length > 0 ? (
            <div className="food-detail-restaurant-list">
              {restaurants.map(restaurant => (
                <RestaurantCard
                  key={restaurant.id}
                  restaurant={restaurant}
                />
              ))}
            </div>
          ) : (
            <div className="food-detail-empty-restaurants">
              <span>🍽️</span>
              <h3>Chưa có địa điểm được cập nhật</h3>
              <p>
                FoodTrip đang cập nhật thêm những nhà hàng phục vụ món ăn này.
              </p>
            </div>
          )}
        </section>

        {/* BACK */}
        <div className="food-detail-bottom">
          <Link to="/" className="food-detail-back-link">
            ← Quay lại khám phá
          </Link>
        </div>

      </div>
    </main>
  )
}

export default FoodDetailPage
