
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FoodTripLogo } from './Header'
import API_BASE_URL from '../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/'

const regions = [
    {
        name: 'Miền Bắc',
        subtitle: 'Nét tinh tế trong văn hóa ẩm thực Bắc Bộ',
        image: '/assets/images/mien-bac.jpg',
        link: '/dac-san/mien-bac',
        className: 'region-north',
    },
    {
        name: 'Miền Trung',
        subtitle: 'Hương vị đậm đà mang bản sắc miền Trung',
        image: '/assets/images/mien-trung.jpg',
        link: '/dac-san/mien-trung',
        className: 'region-central',
    },
    {
        name: 'Miền Nam',
        subtitle: 'Sự phong phú và hào sảng của ẩm thực phương Nam',
        image: '/assets/images/mien-nam.jpg',
        link: '/dac-san/mien-nam',
        className: 'region-south',
    },
]

function getRestaurantImage(image) {
    if (!image) return ''

    if (image.startsWith('http')) return image

    return IMAGE_BASE + image.replace(/^\/+/, '')
}

function HomePage() {
    const [restaurants, setRestaurants] = useState([])
    const [loadingRestaurants, setLoadingRestaurants] = useState(true)
    const [restaurantError, setRestaurantError] = useState(false)

    const fetchRestaurants = async () => {
        try {
            setLoadingRestaurants(true)
            setRestaurantError(false)

            const response = await fetch(`${API}/restaurants.php`)
            const result = await response.json()

            if (
                !response.ok ||
                !result.success ||
                !Array.isArray(result.data)
            ) {
                throw new Error('Không thể lấy danh sách nhà hàng')
            }

            // API đã sắp xếp thứ hạng.
            // Trang chủ chỉ hiển thị 6 nhà hàng đầu tiên.
            setRestaurants(result.data.slice(0, 6))

        } catch (error) {
            console.error('Lỗi tải nhà hàng:', error)
            setRestaurantError(true)

        } finally {
            setLoadingRestaurants(false)
        }
    }

    useEffect(() => {
        fetchRestaurants()
    }, [])

    return (
        <main className="main-container homepage">

            {/* KHÁM PHÁ ẨM THỰC BA MIỀN */}
            <section
                id="vung-mien"
                className="homepage-section region-section"
            >
                <div className="homepage-section-heading">
                    <div>
                        <span className="discovery-eyebrow">
                            TASTE OF VIETNAM
                        </span>

                        <h2 className="homepage-title">
                            Khám phá đặc sản ba miền
                        </h2>

                        <p className="homepage-description">
                            Mỗi vùng đất mang một nét văn hóa ẩm thực riêng.
                            Cùng FoodTrip khám phá những hương vị đặc trưng
                            trên khắp Việt Nam.
                        </p>
                    </div>
                </div>

                <div className="region-grid">
                    {regions.map((region) => (
                        <Link
                            to={region.link}
                            className={`region-card ${region.className}`}
                            key={region.name}
                            style={{
                                backgroundImage: `linear-gradient(
                                    180deg,
                                    rgba(20, 31, 49, 0.02) 20%,
                                    rgba(20, 31, 49, 0.82) 100%
                                ), url("${region.image}")`
                            }}
                        >
                            <div className="region-card-content">
                                <span className="region-card-label">
                                    FOODTRIP DESTINATION
                                </span>

                                <h3>{region.name}</h3>

                                <p>{region.subtitle}</p>

                                <span className="region-card-link">
                                    Khám phá vùng miền
                                    <span>→</span>
                                </span>
                            </div>
                        </Link>
                    ))}
                </div>
            </section>

            {/* QUÁN ĂN NỔI BẬT */}
            <section
                id="quan-an-noi-bat"
                className="homepage-section restaurant-section"
            >
                <div className="homepage-section-heading">
                    <div>
                        <span className="discovery-eyebrow">
                            FEATURED PLACES
                        </span>

                        <h2 className="homepage-title">
                            Địa điểm ẩm thực nổi bật
                        </h2>

                        <p className="homepage-description">
                            Tìm kiếm những địa điểm phù hợp cho hành trình
                            ăn uống tiếp theo của bạn.
                        </p>
                    </div>
                </div>

                {loadingRestaurants ? (
                    <div className="restaurant-loading">
                        <div className="restaurant-spinner"></div>
                        <p>Đang tìm kiếm địa điểm ẩm thực...</p>
                    </div>

                ) : restaurantError ? (
                    <div className="restaurant-empty">
                        <h3>Chưa thể tải danh sách địa điểm</h3>

                        <p>
                            Vui lòng kiểm tra kết nối máy chủ và thử lại sau.
                        </p>

                        <button
                            className="restaurant-retry"
                            onClick={fetchRestaurants}
                        >
                            Thử lại
                        </button>
                    </div>

                ) : restaurants.length === 0 ? (
                    <div className="restaurant-empty">
                        <h3>Chưa có địa điểm ẩm thực</h3>

                        <p>
                            Các nhà hàng sẽ xuất hiện tại đây khi được
                            thêm vào hệ thống FoodTrip.
                        </p>
                    </div>

                ) : (
                    <div className="restaurant-home-grid">
                        {restaurants.map((restaurant, index) => (
                            <Link
                                to={`/nha-hang/${restaurant.id}`}
                                className="restaurant-home-card"
                                key={restaurant.id}
                            >
                                <div className="restaurant-home-image">
                                    {restaurant.image ? (
                                        <img
                                            src={getRestaurantImage(restaurant.image)}
                                            alt={restaurant.name}
                                            onError={(e) => {
                                                e.currentTarget.style.display = 'none'
                                            }}
                                        />
                                    ) : (
                                        <div className="restaurant-image-placeholder">
                                            <span>FOODTRIP</span>
                                        </div>
                                    )}

                                    <span className="restaurant-home-location">
                                        {restaurant.province_name || 'Việt Nam'}
                                    </span>

                                    {index === 0 && (
                                        <span className="restaurant-home-featured">
                                            Nổi bật
                                        </span>
                                    )}
                                </div>

                                <div className="restaurant-home-content">
                                    <h3>{restaurant.name}</h3>

                                    {/* ĐÁNH GIÁ */}
                                    <div className="restaurant-home-rating">
                                        {Number(restaurant.review_count) > 0 ? (
                                            <>
                                                <span className="restaurant-rating-star">
                                                    ★
                                                </span>

                                                <strong>
                                                    {Number(
                                                        restaurant.average_rating
                                                    ).toFixed(1)}
                                                </strong>

                                                <span>
                                                    ({restaurant.review_count} đánh giá)
                                                </span>
                                            </>
                                        ) : (
                                            <span className="restaurant-no-rating">
                                                Chưa có đánh giá
                                            </span>
                                        )}
                                    </div>

                                    {/* ĐỊA CHỈ */}
                                    <p className="restaurant-home-address">
                                        <span>⌖</span>
                                        {restaurant.address || 'Chưa cập nhật địa chỉ'}
                                    </p>

                                    {/* MÔ TẢ */}
                                    {restaurant.description && (
                                        <p className="restaurant-home-description">
                                            {restaurant.description}
                                        </p>
                                    )}

                                    {/* MÓN ĂN */}
                                    <div className="restaurant-home-foods">
                                        {restaurant.foods?.length > 0 ? (
                                            restaurant.foods
                                                .slice(0, 3)
                                                .map((food) => (
                                                    <span key={food.id}>
                                                        {food.name}
                                                    </span>
                                                ))
                                        ) : (
                                            <span>Đang cập nhật món ăn</span>
                                        )}
                                    </div>

                                    {/* SỐ MÓN */}
                                    <div className="restaurant-home-food-count">
                                        <span>
                                            {restaurant.food_count ?? restaurant.foods?.length ?? 0} món ăn
                                        </span>
                                    </div>

                                    <div className="restaurant-home-footer">
                                        <span>Xem chi tiết quán</span>
                                        <strong>→</strong>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>

            {/* GIỚI THIỆU HÀNH TRÌNH FOODTRIP */}
            <section className="foodtrip-journey">
                <div className="journey-content">
                    <span className="journey-eyebrow">
                        YOUR FOOD JOURNEY
                    </span>

                    <h2>
                        Không chỉ là ăn ngon.
                        <br />
                        Đó còn là một hành trình.
                    </h2>

                    <p>
                        Từ những món ăn quen thuộc đến những hương vị mới lạ,
                        hãy để FoodTrip đồng hành cùng bạn trên hành trình
                        khám phá văn hóa ẩm thực Việt Nam.
                    </p>

                    <a href="#vung-mien" className="journey-button">
                        Bắt đầu khám phá
                        <span>→</span>
                    </a>
                </div>

                <div className="journey-decoration">
                    <div className="journey-center">
                        <span>FOOD</span>
                        <strong>TRIP</strong>
                    </div>
                </div>
            </section>

            {/* VỀ FOODTRIP */}
            <section
                id="ve-foodtrip"
                className="about-stats-section"
            >
                <div className="about-stats-container">
                    <div className="about-grid-layout">

                        <div className="about-left-col">
                            <span className="discovery-eyebrow">
                                ABOUT FOODTRIP
                            </span>

                            <h2 className="about-title">
                                VỀ FOODTRIP
                            </h2>

                            <p className="about-subtitle">
                                Nâng tầm văn hóa ẩm thực Việt
                            </p>

                            <p className="about-desc">
                                FoodTrip là nền tảng kết nối cộng đồng
                                yêu ẩm thực, giúp mọi người khám phá
                                những món ăn đặc sản và địa điểm ăn uống
                                từ mọi miền đất nước.
                                <br />
                                <br />
                                Chúng tôi hướng đến việc mang lại trải nghiệm
                                khám phá ẩm thực thuận tiện, trực quan và
                                thú vị hơn.
                            </p>

                            <a
                                href="#vung-mien"
                                className="about-explore-link"
                            >
                                Khám phá FoodTrip
                                <span>→</span>
                            </a>
                        </div>

                        <div className="about-right-col">
                            <div className="about-logo-card">
                                <FoodTripLogo />
                            </div>
                        </div>

                    </div>
                </div>
            </section>

        </main>
    )
}

export default HomePage
