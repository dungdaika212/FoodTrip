
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import './RegionFoodsPage.css'
import './RegionFoodsPage.css'
import API_BASE_URL from '../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/'

const regionConfig = {
    'mien-bac': {
        key: 'north',
        name: 'Miền Bắc',
        subtitle: 'Khám phá nét tinh tế trong văn hóa ẩm thực Bắc Bộ.',
    },
    'mien-trung': {
        key: 'central',
        name: 'Miền Trung',
        subtitle: 'Khám phá những hương vị đậm đà mang bản sắc miền Trung.',
    },
    'mien-nam': {
        key: 'south',
        name: 'Miền Nam',
        subtitle: 'Khám phá sự phong phú và hào sảng của ẩm thực phương Nam.',
    },
}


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
    if (
        (min === null || min === undefined || min === '') &&
        (max === null || max === undefined || max === '')
    ) {
        return 'Đang cập nhật giá'
    }

    const format = (price) =>
        Number(price).toLocaleString('vi-VN') + 'đ'

    if (min !== null && min !== undefined && min !== '' &&
        max !== null && max !== undefined && max !== '') {
        if (Number(min) === Number(max)) return format(min)
        return `${format(min)} - ${format(max)}`
    }

    return format(
        min !== null && min !== undefined && min !== '' ? min : max
    )
}

function RegionFoodsPage() {
    const { region } = useParams()
    const currentRegion = regionConfig[region]

    const [foods, setFoods] = useState([])
    const [provinces, setProvinces] = useState([])
    const [categories, setCategories] = useState([])

    const [provinceId, setProvinceId] = useState('')
    const [categoryId, setCategoryId] = useState('')
    const [searchInput, setSearchInput] = useState('')
    const [search, setSearch] = useState('')

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        if (!currentRegion) {
            window.location.replace('/')
        }
    }, [currentRegion])

    // Tải danh sách tỉnh thành và danh mục
    useEffect(() => {
        if (!currentRegion) return

        const loadOptions = async () => {
            try {
                const [provinceResponse, categoryResponse] =
                    await Promise.all([
                        fetch(`${API}/provinces.php`),
                        fetch(`${API}/categories.php`),
                    ])

                const provinceResult = await provinceResponse.json()
                const categoryResult = await categoryResponse.json()

                if (provinceResult.success) {
                    setProvinces(
                        (provinceResult.data || []).filter(
                            (item) => item.region === currentRegion.key
                        )
                    )
                }

                if (categoryResult.success) {
                    setCategories(categoryResult.data || [])
                }
            } catch (err) {
                console.error('Lỗi tải bộ lọc:', err)
            }
        }

        loadOptions()
    }, [currentRegion])

    // Tải món ăn theo miền và bộ lọc
    useEffect(() => {
        if (!currentRegion) return

        const loadFoods = async () => {
            setLoading(true)
            setError('')

            try {
                const params = new URLSearchParams()
                params.set('region', currentRegion.key)

                if (provinceId) params.set('province_id', provinceId)
                if (categoryId) params.set('category_id', categoryId)
                if (search) params.set('search', search)

                const response = await fetch(
                    `${API}/foods.php?${params.toString()}`
                )

                const result = await response.json()

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || 'Không thể tải món ăn'
                    )
                }

                setFoods(result.data || [])
            } catch (err) {
                setError(err.message || 'Đã xảy ra lỗi khi tải dữ liệu.')
                setFoods([])
            } finally {
                setLoading(false)
            }
        }

        loadFoods()
    }, [currentRegion, provinceId, categoryId, search])

    const handleSearch = (event) => {
        event.preventDefault()
        setSearch(searchInput.trim())
    }

    const resetFilters = () => {
        setProvinceId('')
        setCategoryId('')
        setSearchInput('')
        setSearch('')
    }

    if (!currentRegion) return null

    return (
        <main className="region-foods-page">
            <div className="region-foods-container">

                <Link to="/" className="region-back-link">
                    <span>←</span> Quay lại trang chủ
                </Link>

                <section className="region-page-heading">
                    <span className="region-page-eyebrow">
                        FOODTRIP DESTINATION
                    </span>

                    <h1>Đặc sản {currentRegion.name}</h1>

                    <p>{currentRegion.subtitle}</p>

                    <div className="region-result-count">
                        {loading
                            ? 'Đang tải danh sách món ăn...'
                            : `${foods.length} món ăn được tìm thấy`}
                    </div>
                </section>

                <section className="region-filter-section">
                    <form
                        className="region-search-form"
                        onSubmit={handleSearch}
                    >
                        <input
                            type="text"
                            placeholder="Tìm kiếm món ăn hoặc tỉnh thành..."
                            value={searchInput}
                            onChange={(event) =>
                                setSearchInput(event.target.value)
                            }
                        />

                        <button type="submit">Tìm kiếm</button>
                    </form>

                    <div className="region-filter-controls">
                        <select
                            value={provinceId}
                            onChange={(event) =>
                                setProvinceId(event.target.value)
                            }
                        >
                            <option value="">Tất cả tỉnh/thành</option>

                            {provinces.map((province) => (
                                <option
                                    key={province.id}
                                    value={province.id}
                                >
                                    {province.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={categoryId}
                            onChange={(event) =>
                                setCategoryId(event.target.value)
                            }
                        >
                            <option value="">Tất cả danh mục</option>

                            {categories.map((category) => (
                                <option
                                    key={category.id}
                                    value={category.id}
                                >
                                    {category.name}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            className="region-reset-button"
                            onClick={resetFilters}
                        >
                            Xóa bộ lọc
                        </button>
                    </div>
                </section>

                {error && (
                    <div className="region-error">{error}</div>
                )}

                {loading ? (
                    <div className="region-loading">
                        <div className="region-spinner"></div>
                        <p>Đang tải đặc sản...</p>
                    </div>
                ) : foods.length > 0 ? (
                    <section className="region-food-grid">
                        {foods.map((food) => (
                            <article
                                className="region-food-card"
                                key={food.id}
                            >
                                <Link
                                    to={`/mon-an/${food.slug}`}
                                    className="region-food-card-link"
                                    aria-label={`Xem chi tiết ${food.name}`}
                                >
                                    <div className="region-food-image">
                                        {food.image ? (
                                            <img
                                                src={getImageUrl(food.image)}
                                                alt={food.name}
                                                onError={(event) => {
                                                    event.currentTarget.style.display =
                                                        'none'
                                                }}
                                            />
                                        ) : (
                                            <div className="region-no-image">
                                                Chưa có hình ảnh
                                            </div>
                                        )}
                                    </div>

                                    <div className="region-food-content">
                                        <span className="region-food-category">
                                            {food.category_name || 'Đặc sản'}
                                        </span>

                                        <h2>{food.name}</h2>

                                        <p className="region-food-location">
                                            {food.province_name ||
                                                'Chưa cập nhật địa phương'}
                                        </p>

                                        <p className="region-food-description">
                                            {food.description ||
                                                'Thông tin món ăn đang được cập nhật.'}
                                        </p>

                                        <div className="region-food-bottom">
                                            <strong>
                                                {formatPrice(
                                                    food.price_min,
                                                    food.price_max
                                                )}
                                            </strong>

                                            <span className="region-food-detail-link">
                                                Xem chi tiết →
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            </article>
                        ))}
                    </section>
                ) : (
                    !error && (
                        <div className="region-empty">
                            <h2>Chưa tìm thấy món ăn nào</h2>
                            <p>
                                Hiện chưa có món ăn phù hợp với bộ lọc này.
                                Hãy thử chọn tỉnh thành khác hoặc xóa bộ lọc.
                            </p>

                            <button onClick={resetFilters}>
                                Xem tất cả món ăn
                            </button>
                        </div>
                    )
                )}
            </div>
        </main>
    )
}

export default RegionFoodsPage
