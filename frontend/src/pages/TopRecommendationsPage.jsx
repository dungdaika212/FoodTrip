
import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import './TopRecommendationsPage.css'
import API_BASE_URL from '../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/'

const regions = [
    { label: 'Tất cả', value: '' },
    { label: 'Miền Bắc', value: 'north' },
    { label: 'Miền Trung', value: 'central' },
    { label: 'Miền Nam', value: 'south' },
]

function getImageUrl(image) {
    if (!image) return ''

    if (image.startsWith('http://') || image.startsWith('https://')) {
        return image
    }

    const cleanImage = image.replace(/^\/+/, '')

    if (cleanImage.startsWith('uploads/')) {
        return IMAGE_BASE + cleanImage
    }

    return IMAGE_BASE + 'uploads/foods/' + cleanImage
}

function formatPrice(min, max) {
    const hasMin = min !== null && min !== undefined && min !== ''
    const hasMax = max !== null && max !== undefined && max !== ''

    if (!hasMin && !hasMax) return 'Đang cập nhật giá'

    const format = (price) =>
        Number(price).toLocaleString('vi-VN') + 'đ'

    if (hasMin && hasMax) {
        if (Number(min) === Number(max)) return format(min)
        return `${format(min)} - ${format(max)}`
    }

    return format(hasMin ? min : max)
}

function TopRecommendationsPage() {
    const [foods, setFoods] = useState([])
    const [provinces, setProvinces] = useState([])

    const [activeRegion, setActiveRegion] = useState('')
    const [keyword, setKeyword] = useState('')

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    // Tải danh sách món đề cử và tỉnh thành
    useEffect(() => {
        const loadData = async () => {
            setLoading(true)
            setError('')

            try {
                const [foodResponse, provinceResponse] = await Promise.all([
                    fetch(`${API}/foods.php?top=1`),
                    fetch(`${API}/provinces.php`),
                ])

                const foodResult = await foodResponse.json()
                const provinceResult = await provinceResponse.json()

                if (!foodResponse.ok || !foodResult.success) {
                    throw new Error(
                        foodResult.message || 'Không thể tải danh sách đề cử.'
                    )
                }

                setFoods(foodResult.data || [])

                if (provinceResult.success) {
                    setProvinces(provinceResult.data || [])
                }
            } catch (err) {
                console.error('Lỗi tải Top đề cử:', err)
                setError(err.message || 'Đã xảy ra lỗi khi tải dữ liệu.')
            } finally {
                setLoading(false)
            }
        }

        loadData()
    }, [])

    // Lọc món theo vùng miền và từ khóa
    const filteredFoods = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase()

        return foods.filter((food) => {
            const province = provinces.find(
                (item) => Number(item.id) === Number(food.province_id)
            )

            const matchesRegion =
                !activeRegion || province?.region === activeRegion

            const matchesKeyword =
                !normalizedKeyword ||
                food.name?.toLowerCase().includes(normalizedKeyword) ||
                food.province_name?.toLowerCase().includes(normalizedKeyword)

            return matchesRegion && matchesKeyword
        })
    }, [foods, provinces, activeRegion, keyword])

    return (
        <main className="top-page">
            <div className="top-page-container">

                {/* BREADCRUMB */}
                <div className="top-breadcrumb">
                    <Link to="/">Trang chủ</Link>
                    <span>/</span>
                    <span>Top đề cử</span>
                </div>

                {/* HEADER */}
                <section className="top-page-header">
                    <span className="top-page-eyebrow">
                        FOODTRIP COMMUNITY PICKS
                    </span>

                    <h1>
                        Top đề cử
                        <span> món ngon</span>
                    </h1>

                    <p>
                        Những món ăn nổi bật được tổng hợp từ dữ liệu
                        nhà hàng và đánh giá của cộng đồng FoodTrip.
                        Khám phá những hương vị đặc sắc trên khắp Việt Nam.
                    </p>
                </section>

                {/* HIGHLIGHT */}
                <section className="top-page-highlight">
                    <div className="top-highlight-content">
                        <span className="top-highlight-label">
                            <span>★</span> FOODTRIP SELECTION
                        </span>

                        <h2>
                            Hương vị xứng đáng
                            <br />
                            được khám phá
                        </h2>

                        <p>
                            Mỗi món ăn đều mang trong mình một câu chuyện.
                            FoodTrip giúp bạn tìm kiếm những đặc sản
                            đáng trải nghiệm trên mọi miền đất nước.
                        </p>

                        <Link to="/" className="top-highlight-button">
                            Khám phá ẩm thực <span>→</span>
                        </Link>
                    </div>

                    <div className="top-highlight-decoration">
                        <div className="top-decoration-circle">
                            <span>FOOD</span>
                            <strong>♥</strong>
                            <span>TRIP</span>
                        </div>
                    </div>
                </section>

                {/* FILTER */}
                <section className="top-filter-section">
                    <div className="top-section-title">
                        <div>
                            <span>KHÁM PHÁ</span>
                            <h2>Những món ăn được đề cử</h2>
                        </div>

                        <p>
                            {loading
                                ? 'Đang tải dữ liệu...'
                                : `${filteredFoods.length} món ăn được tìm thấy`}
                        </p>
                    </div>

                    <div className="top-filter-bar">
                        <div className="top-region-filters">
                            {regions.map((region) => (
                                <button
                                    key={region.value}
                                    className={
                                        activeRegion === region.value
                                            ? 'top-filter-button active'
                                            : 'top-filter-button'
                                    }
                                    onClick={() => setActiveRegion(region.value)}
                                >
                                    {region.label}
                                </button>
                            ))}
                        </div>

                        <div className="top-search">
                            <span>⌕</span>
                            <input
                                type="text"
                                placeholder="Tìm món ăn..."
                                value={keyword}
                                onChange={(event) =>
                                    setKeyword(event.target.value)
                                }
                            />
                        </div>
                    </div>
                </section>

                {/* FOOD LIST */}
                <section className="top-page-content">

                    {loading ? (
                        <div className="top-page-status">
                            <div className="top-loading-spinner"></div>
                            <p>Đang tổng hợp danh sách món ngon...</p>
                        </div>
                    ) : error ? (
                        <div className="top-page-status top-page-error">
                            <span>!</span>
                            <h2>Không thể tải danh sách đề cử</h2>
                            <p>{error}</p>
                            <button onClick={() => window.location.reload()}>
                                Thử tải lại
                            </button>
                        </div>
                    ) : filteredFoods.length > 0 ? (
                        <>
                            <div className="top-list-intro">
                                <span>FOODTRIP RANKING</span>
                                <p>
                                    Thứ hạng được cập nhật tự động theo dữ liệu
                                    đánh giá và số lượng nhà hàng phục vụ món ăn.
                                </p>
                            </div>

                            <div className="top-food-grid">
                                {filteredFoods.map((food, index) => {
                                    const reviewCount = Number(food.review_count || 0)
                                    const restaurantCount = Number(food.restaurant_count || 0)
                                    const rating = Number(food.rating_avg || 0)

                                    return (
                                        <article
                                            className="top-food-card"
                                            key={food.id}
                                        >
                                            <Link
                                                to={`/mon-an/${food.slug}`}
                                                className="top-food-card-link"
                                                aria-label={`Xem chi tiết ${food.name}`}
                                            >
                                                <div className="top-food-image">
                                                    <div className="top-food-image-fallback">
                                                        Chưa có hình ảnh
                                                    </div>

                                                    {food.image && (
                                                        <img
                                                            src={getImageUrl(food.image)}
                                                            alt={food.name}
                                                            onError={(event) => {
                                                                event.currentTarget.style.display = 'none'
                                                            }}
                                                        />
                                                    )}

                                                    <div className="top-food-rank">
                                                        <span>TOP</span>
                                                        <strong>{index + 1}</strong>
                                                    </div>

                                                    <span className="top-food-category">
                                                        {food.category_name || 'Đặc sản'}
                                                    </span>
                                                </div>

                                                <div className="top-food-content">
                                                    <p className="top-food-location">
                                                        <span>⌖</span>
                                                        {food.province_name ||
                                                            'Chưa cập nhật địa phương'}
                                                    </p>

                                                    <h3>{food.name}</h3>

                                                    <p className="top-food-description">
                                                        {food.description ||
                                                            'Thông tin món ăn đang được cập nhật.'}
                                                    </p>

                                                    <div className="top-food-price">
                                                        {formatPrice(
                                                            food.price_min,
                                                            food.price_max
                                                        )}
                                                    </div>

                                                    <div className="top-food-stats">
                                                        <div className="top-food-rating">
                                                            {reviewCount > 0 ? (
                                                                <>
                                                                    <span className="top-rating-star">★</span>
                                                                    <strong>{rating.toFixed(1)}</strong>
                                                                    <span>
                                                                        ({reviewCount} đánh giá)
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                <span className="top-pending-rating">
                                                                    Đang chờ đánh giá
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="top-restaurant-count">
                                                            <span>⌂</span>
                                                            {restaurantCount} nhà hàng
                                                        </div>
                                                    </div>

                                                    <div className="top-food-card-footer">
                                                        <span>Khám phá món ăn</span>
                                                        <strong>→</strong>
                                                    </div>
                                                </div>
                                            </Link>
                                        </article>
                                    )
                                })}
                            </div>
                        </>
                    ) : (
                        <div className="top-page-empty">
                            <div className="top-page-empty-icon">
                                <span>⌕</span>
                            </div>

                            <span className="top-empty-label">
                                FOODTRIP COMMUNITY
                            </span>

                            <h2>Không tìm thấy món ăn phù hợp</h2>

                            <p>
                                Không có món ăn nào phù hợp với từ khóa
                                hoặc vùng miền bạn đã chọn.
                                Hãy thử tìm kiếm với từ khóa khác nhé.
                            </p>

                            <button
                                className="top-page-back-button"
                                onClick={() => {
                                    setKeyword('')
                                    setActiveRegion('')
                                }}
                            >
                                Xem tất cả món ăn
                            </button>
                        </div>
                    )}
                </section>

                {/* CRITERIA */}
                <section className="top-criteria">
                    <div className="top-criteria-heading">
                        <span>TIÊU CHÍ ĐỀ CỬ</span>
                        <h2>Điều gì tạo nên một món ăn nổi bật?</h2>
                        <p>
                            FoodTrip xây dựng bảng đề cử dựa trên dữ liệu
                            thực tế từ hệ thống.
                        </p>
                    </div>

                    <div className="top-criteria-grid">
                        <div className="top-criteria-card">
                            <span className="top-criteria-icon">★</span>
                            <h3>Đánh giá cộng đồng</h3>
                            <p>
                                Ưu tiên những món ăn có đánh giá tích cực
                                từ trải nghiệm thực tế tại nhà hàng.
                            </p>
                        </div>

                        <div className="top-criteria-card">
                            <span className="top-criteria-icon">♥</span>
                            <h3>Độ phổ biến</h3>
                            <p>
                                Ghi nhận số lượng nhà hàng đang phục vụ
                                từng món ăn trên hệ thống FoodTrip.
                            </p>
                        </div>

                        <div className="top-criteria-card">
                            <span className="top-criteria-icon">⌖</span>
                            <h3>Bản sắc vùng miền</h3>
                            <p>
                                Tôn vinh những món ăn đặc trưng,
                                mang dấu ấn văn hóa của từng vùng đất Việt Nam.
                            </p>
                        </div>
                    </div>
                </section>

                {/* FOOTNOTE */}
                <div className="top-page-note">
                    <span>FOODTRIP</span>
                    <p>
                        Mỗi món ngon là một câu chuyện văn hóa.
                    </p>
                </div>

            </div>
        </main>
    )
}

export default TopRecommendationsPage
