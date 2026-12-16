
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import './RestaurantDetailPage.css'
import API_BASE_URL from '../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/'
const MAX_IMAGES = 5
const MAX_IMAGE_SIZE = 5 * 1024 * 1024

function getImageUrl(image) {
  if (!image) return ''

  if (image.startsWith('http') || image.startsWith('data:')) {
    return image
  }

  const cleanPath = image.replace(/^\/+/, '')

  // Nếu database chỉ lưu tên file thì thêm thư mục uploads/foods
  if (!cleanPath.includes('/')) {
    return IMAGE_BASE + 'uploads/foods/' + cleanPath
  }

  return IMAGE_BASE + cleanPath
}
function formatPrice(price) {
  if (price === null || price === undefined || price === '') {
    return 'Chưa cập nhật'
  }
  return Number(price).toLocaleString('vi-VN') + ' đ'
}

function formatDate(date) {
  if (!date) return ''
  const value = new Date(date.replace(' ', 'T'))
  if (Number.isNaN(value.getTime())) return date
  return value.toLocaleDateString('vi-VN')
}

function Stars({ value = 0, size = 'normal' }) {
  const rating = Number(value) || 0

  return (
    <span className={`restaurant-stars restaurant-stars-${size}`} aria-label={`${rating} trên 5 sao`}>
      {'★'.repeat(Math.round(rating))}
      <span className="restaurant-stars-empty">
        {'★'.repeat(5 - Math.round(rating))}
      </span>
    </span>
  )
}

function RatingBar({ label, value, count, total }) {
  const percentage = total > 0 ? (count / total) * 100 : 0

  return (
    <div className="restaurant-rating-bar-row">
      <span>{label}</span>
      <div className="restaurant-rating-track">
        <div style={{ width: `${percentage}%` }} />
      </div>
      <small>{count || 0}</small>
    </div>
  )
}

function RestaurantDetailPage() {
  const { id } = useParams()
  const { user, openLogin } = useAuth()

  const [restaurant, setRestaurant] = useState(null)
  const [reviews, setReviews] = useState([])
  const [summary, setSummary] = useState({})
  const [loading, setLoading] = useState(true)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [selectedImages, setSelectedImages] = useState([])
  const [editingReview, setEditingReview] = useState(false)

  const [form, setForm] = useState({
    food_rating: 5,
    service_rating: 5,
    atmosphere_rating: 5,
    comment: ''
  })

  const myReview = useMemo(() => {
    if (!user) return null

    return reviews.find(review =>
      String(review.user_id) === String(user.id)
    ) || null
  }, [reviews, user])

  async function loadRestaurant() {
    const response = await fetch(`${API}/restaurants.php?id=${id}`, {
      credentials: 'include'
    })

    const result = await response.json()

    if (!response.ok || result.success === false) {
      throw new Error(result.message || 'Không thể tải thông tin nhà hàng.')
    }

    const data = result.data
    const item = data?.restaurant || data

    if (!item || !item.id) {
      throw new Error('Không tìm thấy nhà hàng này.')
    }

    setRestaurant(item)
  }

  async function loadReviews() {
    setReviewLoading(true)

    try {
      const response = await fetch(`${API}/reviews.php?restaurant_id=${id}`, {
        credentials: 'include'
      })

      const result = await response.json()

      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Không thể tải đánh giá.')
      }

      setReviews(result.data?.reviews || [])
      setSummary(result.data?.summary || {})
    } catch (err) {
      setMessage(err.message)
    } finally {
      setReviewLoading(false)
    }
  }

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(`${API}/restaurants.php?id=${id}`, {
          credentials: 'include'
        })

        const result = await response.json()

        if (!response.ok || result.success === false) {
          throw new Error(result.message || 'Không thể tải thông tin nhà hàng.')
        }

        const item = result.data?.restaurant || result.data

        if (!item || !item.id) {
          throw new Error('Không tìm thấy nhà hàng này.')
        }

        if (!active) return
        setRestaurant(item)

        const reviewResponse = await fetch(
          `${API}/reviews.php?restaurant_id=${id}`,
          { credentials: 'include' }
        )

        const reviewResult = await reviewResponse.json()

        if (!reviewResponse.ok || reviewResult.success === false) {
          throw new Error(reviewResult.message || 'Không thể tải đánh giá.')
        }

        if (!active) return

        setReviews(reviewResult.data?.reviews || [])
        setSummary(reviewResult.data?.summary || {})
      } catch (err) {
        if (active) setError(err.message || 'Đã xảy ra lỗi.')
      } finally {
        if (active) setLoading(false)
      }
    }

    initialize()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (!myReview || editingReview) return

    setForm({
      food_rating: Number(myReview.food_rating) || 5,
      service_rating: Number(myReview.service_rating) || 5,
      atmosphere_rating: Number(myReview.atmosphere_rating) || 5,
      comment: myReview.comment || ''
    })
  }, [myReview, editingReview])

  function handleImageChange(event) {
    const files = Array.from(event.target.files || [])
    const validFiles = []
    let warning = ''

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        warning = 'Chỉ được chọn tệp hình ảnh.'
        continue
      }

      if (file.size > MAX_IMAGE_SIZE) {
        warning = `${file.name} vượt quá dung lượng 5MB.`
        continue
      }

      validFiles.push(file)
    }

    const combined = [...selectedImages, ...validFiles].slice(0, MAX_IMAGES)
    setSelectedImages(combined)

    if (files.length + selectedImages.length > MAX_IMAGES) {
      warning = 'Mỗi đánh giá chỉ được tải tối đa 5 ảnh.'
    }

    setMessage(warning)
    event.target.value = ''
  }

  function removeSelectedImage(index) {
    setSelectedImages(current => current.filter((_, i) => i !== index))
  }

  function updateRating(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage('')

    if (!user) {
      openLogin?.()
      return
    }

    if (
      !form.food_rating ||
      !form.service_rating ||
      !form.atmosphere_rating
    ) {
      setMessage('Vui lòng chấm điểm đầy đủ cả 3 tiêu chí.')
      return
    }

    const formData = new FormData()
    formData.append('restaurant_id', id)
    formData.append('food_rating', form.food_rating)
    formData.append('service_rating', form.service_rating)
    formData.append('atmosphere_rating', form.atmosphere_rating)
    formData.append('comment', form.comment)

    selectedImages.forEach(file => {
      formData.append('images[]', file)
    })

    try {
      setSubmitting(true)

      const response = await fetch(`${API}/reviews.php`, {
        method: 'POST',
        credentials: 'include',
        body: formData
      })

      const result = await response.json()

      if (!response.ok || result.success === false) {
        throw new Error(result.message || 'Không thể gửi đánh giá.')
      }

      setMessage(result.message || 'Đánh giá của bạn đã được lưu!')
      setSelectedImages([])
      setEditingReview(false)
      await loadReviews()
    } catch (err) {
      setMessage(err.message || 'Đã xảy ra lỗi khi gửi đánh giá.')
    } finally {
      setSubmitting(false)
    }
  }

  function startEditing() {
    if (!user) {
      openLogin?.()
      return
    }

    setEditingReview(true)
    setSelectedImages([])
    setForm({
      food_rating: Number(myReview?.food_rating) || 5,
      service_rating: Number(myReview?.service_rating) || 5,
      atmosphere_rating: Number(myReview?.atmosphere_rating) || 5,
      comment: myReview?.comment || ''
    })
  }

  function cancelEditing() {
    setEditingReview(false)
    setSelectedImages([])
    setMessage('')
  }

  if (loading) {
    return (
      <main className="restaurant-detail-page">
        <div className="restaurant-detail-loading">
          <div className="restaurant-detail-spinner" />
          <p>Đang tải thông tin nhà hàng...</p>
        </div>
      </main>
    )
  }

  if (error || !restaurant) {
    return (
      <main className="restaurant-detail-page">
        <div className="restaurant-detail-error">
          <h2>Không tìm thấy nhà hàng</h2>
          <p>{error}</p>
          <Link to="/">Quay về trang chủ</Link>
        </div>
      </main>
    )
  }

  const foods = Array.isArray(restaurant.foods) ? restaurant.foods : []
  const averageRating = Number(summary.average_rating) || 0
  const totalReviews = Number(summary.total_reviews) || 0

  const ratingCriteria = [
    { key: 'food_rating', label: 'Chất lượng món ăn', icon: '🍜' },
    { key: 'service_rating', label: 'Chất lượng phục vụ', icon: '🤝' },
    { key: 'atmosphere_rating', label: 'Không gian & vệ sinh', icon: '✨' }
  ]

  return (
    <main className="restaurant-detail-page">
      <div className="restaurant-detail-container">
        <div className="restaurant-detail-breadcrumb">
          <Link to="/">Trang chủ</Link>
          <span>/</span>
          <span>Nhà hàng</span>
          <span>/</span>
          <strong>{restaurant.name}</strong>
        </div>

        <section className="restaurant-detail-hero">
          <div className="restaurant-detail-cover">
            {restaurant.image ? (
              <img src={getImageUrl(restaurant.image)} alt={restaurant.name} />
            ) : (
              <div className="restaurant-detail-cover-placeholder">🍽️</div>
            )}
          </div>

          <div className="restaurant-detail-hero-content">
            <span className="restaurant-detail-eyebrow">
              KHÁM PHÁ ĐỊA ĐIỂM ẨM THỰC
            </span>

            <h1>{restaurant.name}</h1>

            <p className="restaurant-detail-address">
              📍 {restaurant.address || 'Chưa cập nhật địa chỉ'}
            </p>

            {restaurant.phone && (
              <p className="restaurant-detail-phone">
                ☎ {restaurant.phone}
              </p>
            )}

            <div className="restaurant-detail-hero-rating">
              <strong>{averageRating ? averageRating.toFixed(1) : '—'}</strong>
              <div>
                <Stars value={averageRating} />
                <span>{totalReviews} lượt đánh giá</span>
              </div>
            </div>
          </div>
        </section>

        <section className="restaurant-detail-about">
          <div className="restaurant-detail-section-heading">
            <span>GIỚI THIỆU</span>
            <h2>Về nhà hàng</h2>
          </div>

          <p>
            {restaurant.description || 'Thông tin giới thiệu về nhà hàng đang được cập nhật.'}
          </p>
        </section>

        <section className="restaurant-detail-foods">
          <div className="restaurant-detail-section-heading">
            <span>THỰC ĐƠN NỔI BẬT</span>
            <h2>Các món ăn tại đây</h2>
          </div>

          {foods.length > 0 ? (
            <div className="restaurant-detail-food-grid">
              {foods.map(food => (
                <Link
                  to={`/mon-an/${food.slug}`}
                  className="restaurant-detail-food-card"
                  key={food.id}
                >
                  <div className="restaurant-detail-food-image">
                    {food.image ? (
                      <img src={getImageUrl(food.image)} alt={food.name} />
                    ) : (
                      <span>🍜</span>
                    )}
                  </div>

                  <div className="restaurant-detail-food-content">
                    <h3>{food.name}</h3>
                    <p>{formatPrice(food.price)}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="restaurant-detail-empty">
              Nhà hàng chưa cập nhật món ăn.
            </p>
          )}
        </section>

        <section className="restaurant-detail-location">
          <div className="restaurant-detail-section-heading">
            <span>VỊ TRÍ</span>
            <h2>Tìm đường đến nhà hàng</h2>
          </div>

          <div className="restaurant-detail-map">
            {restaurant.latitude && restaurant.longitude ? (
              <iframe
                title={`Bản đồ ${restaurant.name}`}
                src={`https://www.google.com/maps?q=${restaurant.latitude},${restaurant.longitude}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="restaurant-detail-map-empty">
                <span>📍</span>
                <p>Nhà hàng chưa cập nhật tọa độ bản đồ.</p>
              </div>
            )}
          </div>

          {restaurant.google_maps_url && (
            <a
              href={restaurant.google_maps_url}
              target="_blank"
              rel="noreferrer"
              className="restaurant-detail-directions"
            >
              Mở Google Maps
            </a>
          )}
        </section>

        <section className="restaurant-detail-reviews">
          <div className="restaurant-detail-section-heading">
            <span>ĐÁNH GIÁ TỪ THỰC KHÁCH</span>
            <h2>Trải nghiệm của cộng đồng</h2>
          </div>

          <div className="restaurant-review-overview">
            <div className="restaurant-review-score">
              <strong>{averageRating ? averageRating.toFixed(1) : '—'}</strong>
              <Stars value={averageRating} size="large" />
              <span>{totalReviews} đánh giá</span>
            </div>

            <div className="restaurant-review-breakdown">
              {[5, 4, 3, 2, 1].map(star => (
                <RatingBar
                  key={star}
                  label={`${star} sao`}
                  count={Number(summary[[
                    'zero',
                    'one',
                    'two',
                    'three',
                    'four',
                    'five'
                  ][star] + '_stars']) || 0}
                  total={totalReviews}
                />
              ))}
            </div>

            <div className="restaurant-review-criteria-summary">
              {ratingCriteria.map(item => (
                <div key={item.key}>
                  <span>{item.icon} {item.label}</span>
                  <strong>
                    {summary[
                      item.key === 'food_rating'
                        ? 'average_food_rating'
                        : item.key === 'service_rating'
                          ? 'average_service_rating'
                          : 'average_atmosphere_rating'
                    ]
                      ? Number(summary[
                          item.key === 'food_rating'
                            ? 'average_food_rating'
                            : item.key === 'service_rating'
                              ? 'average_service_rating'
                              : 'average_atmosphere_rating'
                        ]).toFixed(1)
                      : '—'}
                    /5
                  </strong>
                </div>
              ))}
            </div>
          </div>

          <div className="restaurant-review-form-card">
            <div className="restaurant-review-form-heading">
              <div>
                <span>CHIA SẺ TRẢI NGHIỆM</span>
                <h3>{myReview && !editingReview ? 'Đánh giá của bạn' : 'Bạn trải nghiệm nhà hàng thế nào?'}</h3>
              </div>

              {myReview && !editingReview && (
                <button
                  type="button"
                  className="restaurant-review-edit-button"
                  onClick={startEditing}
                >
                  Chỉnh sửa đánh giá
                </button>
              )}
            </div>

            {myReview && !editingReview ? (
              <div className="restaurant-my-review">
                <div className="restaurant-my-review-top">
                  <strong>Đánh giá gần nhất của bạn</strong>
                  <span>{formatDate(myReview.created_at)}</span>
                </div>

                <div className="restaurant-my-review-ratings">
                  {ratingCriteria.map(item => (
                    <span key={item.key}>
                      {item.label}: <strong>{myReview[item.key]}/5</strong>
                    </span>
                  ))}
                </div>

                <p>{myReview.comment || 'Không có nhận xét.'}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="restaurant-review-rating-fields">
                  {ratingCriteria.map(item => (
                    <div className="restaurant-review-rating-field" key={item.key}>
                      <label>{item.icon} {item.label}</label>

                      <div className="restaurant-review-star-picker">
                        {[1, 2, 3, 4, 5].map(value => (
                          <button
                            type="button"
                            key={value}
                            className={value <= form[item.key] ? 'active' : ''}
                            onClick={() => updateRating(item.key, value)}
                            aria-label={`${value} sao`}
                          >
                            ★
                          </button>
                        ))}
                        <span>{form[item.key]}/5</span>
                      </div>
                    </div>
                  ))}
                </div>

                <label className="restaurant-review-comment-label">
                  Nhận xét của bạn
                  <textarea
                    value={form.comment}
                    onChange={event =>
                      setForm(current => ({
                        ...current,
                        comment: event.target.value
                      }))
                    }
                    rows={4}
                    maxLength={2000}
                    placeholder="Chia sẻ cảm nhận về món ăn, cách phục vụ và không gian..."
                  />
                </label>

                <div className="restaurant-review-upload">
                  <label htmlFor="restaurant-review-images">
                    <span>＋</span> Thêm hình ảnh (tối đa 5 ảnh, mỗi ảnh 5MB)
                  </label>

                  <input
                    id="restaurant-review-images"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageChange}
                  />

                  {selectedImages.length > 0 && (
                    <div className="restaurant-review-preview">
                      {selectedImages.map((file, index) => (
                        <div key={`${file.name}-${index}`}>
                          <img src={URL.createObjectURL(file)} alt={file.name} />
                          <button
                            type="button"
                            onClick={() => removeSelectedImage(index)}
                            aria-label="Xóa ảnh"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {message && (
                  <p className="restaurant-review-message">{message}</p>
                )}

                <div className="restaurant-review-form-actions">
                  <button type="submit" disabled={submitting}>
                    {submitting
                      ? 'Đang gửi...'
                      : myReview
                        ? 'Lưu thay đổi'
                        : 'Gửi đánh giá'}
                  </button>

                  {editingReview && (
                    <button
                      type="button"
                      className="restaurant-review-cancel-button"
                      onClick={cancelEditing}
                    >
                      Hủy
                    </button>
                  )}
                </div>
              </form>
            )}

            {!user && (
              <p className="restaurant-review-login-note">
                Bạn cần đăng nhập để gửi đánh giá.
                <button type="button" onClick={() => openLogin?.()}>
                  Đăng nhập ngay
                </button>
              </p>
            )}
          </div>

          <div className="restaurant-review-list-heading">
            <h3>Đánh giá từ mọi người</h3>
            <span>{totalReviews} lượt chia sẻ</span>
          </div>

          {reviewLoading ? (
            <p className="restaurant-detail-empty">Đang tải đánh giá...</p>
          ) : reviews.length > 0 ? (
            <div className="restaurant-review-list">
              {reviews.map(review => (
                <article className="restaurant-review-card" key={review.id}>
                  <div className="restaurant-review-user">
                    <div className="restaurant-review-avatar">
                      {(review.full_name || review.user_name || 'U')
                        .charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <strong>
                        {review.full_name || review.user_name || 'Người dùng FoodTrip'}
                      </strong>
                      <span>{formatDate(review.created_at)}</span>
                    </div>

                    <div className="restaurant-review-overall">
                      <Stars value={review.rating} />
                      <strong>{Number(review.rating).toFixed(1)}</strong>
                    </div>
                  </div>

                  <div className="restaurant-review-card-criteria">
                    <span>Món ăn: {review.food_rating}/5</span>
                    <span>Phục vụ: {review.service_rating}/5</span>
                    <span>Không gian: {review.atmosphere_rating}/5</span>
                  </div>

                  {review.comment && (
                    <p className="restaurant-review-comment">
                      {review.comment}
                    </p>
                  )}

                  {Array.isArray(review.images) && review.images.length > 0 && (
                    <div className="restaurant-review-images">
                      {review.images.map((image, index) => (
                        <a
                          href={getImageUrl(image)}
                          target="_blank"
                          rel="noreferrer"
                          key={`${image}-${index}`}
                        >
                          <img src={getImageUrl(image)} alt="Ảnh đánh giá" />
                        </a>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="restaurant-detail-empty">
              <span>💬</span>
              <h3>Chưa có đánh giá nào</h3>
              <p>Hãy là người đầu tiên chia sẻ trải nghiệm tại đây.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

export default RestaurantDetailPage
