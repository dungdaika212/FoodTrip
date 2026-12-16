
import { useEffect, useState } from 'react'
import './CommunityRecommendationsPage.css'
import { useAuth } from '../../contexts/AuthContext'
import API_BASE_URL from '../../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/uploads/submissions/'
const ITEMS_PER_PAGE = 16

// Ảnh minh họa khi đề cử chưa có ảnh riêng
const FOOD_FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=85'

const RESTAURANT_FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=85'

const HERO_IMAGE =
    'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?auto=format&fit=crop&w=1800&q=90'

const initialForm = {
    type: 'food',
    name: '',
    province_id: '',
    category_id: '',
    description: '',
    ingredients: '',
    price_min: '',
    price_max: '',
    address: '',
    phone: '',
    google_maps_url: '',
    image: null
}

const benefits = [
    {
        image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=85',
        title: 'Chia sẻ món ngon',
        description:
            'Giới thiệu những món ăn đặc sắc mà bạn biết đến với mọi người.'
    },
    {
        image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=85',
        title: 'Khám phá địa điểm',
        description:
            'Gợi ý những quán ăn và địa điểm ẩm thực đáng để trải nghiệm.'
    },
    {
        image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=800&q=85',
        title: 'Lan tỏa văn hóa',
        description:
            'Cùng cộng đồng gìn giữ và lan tỏa nét đẹp ẩm thực Việt Nam.'
    }
]

function getSubmissionImage(item) {
    if (!item.image) {
        return item.type === 'food'
            ? FOOD_FALLBACK_IMAGE
            : RESTAURANT_FALLBACK_IMAGE
    }

    if (
        item.image.startsWith('http://') ||
        item.image.startsWith('https://')
    ) {
        return item.image
    }

    return IMAGE_BASE + item.image
}

function formatPrice(value) {
    if (value === null || value === undefined || value === '') {
        return null
    }

    return Number(value).toLocaleString('vi-VN') + ' đ'
}

function CommunityRecommendationsPage() {
    const { user, openLogin } = useAuth()

    const [submissions, setSubmissions] = useState([])
    const [provinces, setProvinces] = useState([])
    const [categories, setCategories] = useState([])

    const [form, setForm] = useState(initialForm)
    const [loadingList, setLoadingList] = useState(true)
    const [loadingForm, setLoadingForm] = useState(false)
    const [modalOpen, setModalOpen] = useState(false)
    const [pageError, setPageError] = useState('')
    const [formMessage, setFormMessage] = useState('')
    const [formSuccess, setFormSuccess] = useState(false)
    const [currentPage, setCurrentPage] = useState(1)

    const totalPages = Math.ceil(submissions.length / ITEMS_PER_PAGE)

    const currentSubmissions = submissions.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    )

    const goToPage = page => {
        if (page < 1 || page > totalPages) return

        setCurrentPage(page)

        document.querySelector('.community-list-section')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        })
    }

    const fetchPublicSubmissions = async () => {
        try {
            setLoadingList(true)

            const response = await fetch(`${API}/submissions.php?public=1`)
            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || 'Không thể tải đề cử cộng đồng.'
                )
            }

            setSubmissions(result.data || [])
            setCurrentPage(1)
            setPageError('')
        } catch (error) {
            console.error(error)
            setPageError(error.message || 'Không thể kết nối đến máy chủ.')
        } finally {
            setLoadingList(false)
        }
    }

    const fetchFormOptions = async () => {
        try {
            const [provinceResponse, categoryResponse] = await Promise.all([
                fetch(`${API}/provinces.php`),
                fetch(`${API}/categories.php`)
            ])

            const [provinceResult, categoryResult] = await Promise.all([
                provinceResponse.json(),
                categoryResponse.json()
            ])

            if (provinceResult.success) {
                setProvinces(provinceResult.data || [])
            }

            if (categoryResult.success) {
                setCategories(categoryResult.data || [])
            }
        } catch (error) {
            console.error('Lỗi tải danh mục biểu mẫu:', error)
        }
    }

    useEffect(() => {
        fetchPublicSubmissions()
        fetchFormOptions()
    }, [])

    // Đóng popup bằng ESC và khóa cuộn trang phía sau.
    useEffect(() => {
        if (!modalOpen) return

        const handleKeyDown = event => {
            if (event.key === 'Escape' && !loadingForm) {
                setModalOpen(false)
            }
        }

        const previousOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', handleKeyDown)

        return () => {
            document.body.style.overflow = previousOverflow
            window.removeEventListener('keydown', handleKeyDown)
        }
    }, [modalOpen, loadingForm])

    const openSubmissionModal = () => {
        if (!user) {
            openLogin()
            return
        }

        setForm(initialForm)
        setModalOpen(true)
        setFormMessage('')
        setFormSuccess(false)
    }

    const closeSubmissionModal = () => {
        if (loadingForm) return
        setModalOpen(false)
    }

    const handleTypeChange = type => {
        setForm(current => ({
            ...initialForm,
            type,
            province_id: current.province_id
        }))

        setFormMessage('')
        setFormSuccess(false)
    }

    const handleChange = event => {
        const { name, value, files } = event.target

        setForm(current => ({
            ...current,
            [name]: files ? files[0] : value
        }))
    }

    const handleSubmit = async event => {
        event.preventDefault()

        setFormMessage('')
        setFormSuccess(false)

        if (!user) {
            setModalOpen(false)
            openLogin()
            return
        }

        if (!form.name.trim()) {
            setFormMessage('Vui lòng nhập tên món ăn hoặc quán ăn.')
            return
        }

        if (!form.province_id) {
            setFormMessage('Vui lòng chọn tỉnh/thành phố.')
            return
        }

        if (form.type === 'food' && !form.category_id) {
            setFormMessage('Vui lòng chọn danh mục món ăn.')
            return
        }

        if (form.type === 'restaurant' && !form.address.trim()) {
            setFormMessage('Vui lòng nhập địa chỉ quán ăn.')
            return
        }

        if (
            form.type === 'food' &&
            form.price_min !== '' &&
            form.price_max !== '' &&
            Number(form.price_min) > Number(form.price_max)
        ) {
            setFormMessage('Giá thấp nhất không thể lớn hơn giá cao nhất.')
            return
        }

        const formData = new FormData()

        formData.append('type', form.type)
        formData.append('name', form.name.trim())
        formData.append('province_id', form.province_id)
        formData.append('description', form.description.trim())

        if (form.image) {
            formData.append('image', form.image)
        }

        if (form.type === 'food') {
            formData.append('category_id', form.category_id)
            formData.append('ingredients', form.ingredients.trim())
            formData.append('price_min', form.price_min)
            formData.append('price_max', form.price_max)
        } else {
            formData.append('address', form.address.trim())
            formData.append('phone', form.phone.trim())
            formData.append('google_maps_url', form.google_maps_url.trim())
        }

        try {
            setLoadingForm(true)

            const response = await fetch(`${API}/submissions.php`, {
                method: 'POST',
                credentials: 'include',
                body: formData
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Gửi đề cử thất bại.')
            }

            setFormSuccess(true)
            setFormMessage(
                result.message ||
                'Đã gửi đề cử thành công! Đề cử sẽ được hiển thị sau khi quản trị viên duyệt.'
            )

            setForm(initialForm)
            event.target.reset()

            await fetchPublicSubmissions()
        } catch (error) {
            console.error(error)
            setFormSuccess(false)
            setFormMessage(error.message || 'Không thể kết nối đến máy chủ!')
        } finally {
            setLoadingForm(false)
        }
    }

    return (
        <main className="community-page">

            {/* HERO */}
            <section
                className="community-hero"
                style={{ '--community-hero-image': `url("${HERO_IMAGE}")` }}
            >
                <div className="community-hero-overlay" />

                <div className="community-hero-content">
                    <span className="community-eyebrow">
                        FOODTRIP COMMUNITY
                    </span>

                    <h1>
                        Cùng cộng đồng
                        <br />
                        khám phá món ngon
                        <br />
                        <span>Việt Nam</span>
                    </h1>

                    <p>
                        Mỗi người đều có một món ngon muốn chia sẻ.
                        Hãy cùng FoodTrip lưu giữ những hương vị đặc sắc
                        và lan tỏa nét đẹp ẩm thực Việt Nam.
                    </p>

                    <button
                        type="button"
                        className="community-cta"
                        onClick={openSubmissionModal}
                    >
                        Gửi đề cử của bạn
                        <span>→</span>
                    </button>
                </div>

                <div className="community-hero-caption">
                    <span>ẨM THỰC VIỆT NAM</span>
                    <strong>Hương vị kết nối mọi miền</strong>
                </div>
            </section>

            {/* GIỚI THIỆU */}
            <section className="community-intro">
                <div className="community-section-heading">
                    <span>CHIA SẺ CÙNG NHAU</span>
                    <h2>Mỗi đề cử là một câu chuyện ẩm thực</h2>
                    <p>
                        Bạn có thể giới thiệu một món đặc sản quê hương,
                        một quán ăn ngon hoặc một địa điểm ẩm thực thú vị.
                    </p>
                </div>

                <div className="community-benefits">
                    {benefits.map((benefit, index) => (
                        <article
                            className="community-benefit-card"
                            key={benefit.title}
                        >
                            <div className="community-benefit-image-wrap">
                                <img
                                    src={benefit.image}
                                    alt={benefit.title}
                                    className="community-benefit-image"
                                    loading="lazy"
                                />
                                <span className="community-benefit-number">
                                    0{index + 1}
                                </span>
                            </div>

                            <div className="community-benefit-content">
                                <h3>{benefit.title}</h3>
                                <p>{benefit.description}</p>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            {/* DANH SÁCH ĐỀ CỬ */}
            <section className="community-list-section">
                <div className="community-list-heading">
                    <div>
                        <span>GÓC CHIA SẺ</span>
                        <h2>Đề cử từ cộng đồng</h2>
                        <p>
                            Những món ngon và địa điểm được thành viên
                            FoodTrip chia sẻ và đã được kiểm duyệt.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="community-reload-btn"
                        onClick={fetchPublicSubmissions}
                        disabled={loadingList}
                    >
                        <span className="reload-symbol">↻</span>
                        Làm mới
                    </button>
                </div>

                {loadingList ? (
                    <div className="community-empty">
                        <div className="community-loading-line" />
                        <h3>Đang tải đề cử...</h3>
                        <p>
                            FoodTrip đang tìm những chia sẻ mới nhất từ cộng đồng.
                        </p>
                    </div>
                ) : pageError ? (
                    <div className="community-empty">
                        <div className="community-empty-mark">!</div>
                        <h3>Chưa thể tải danh sách đề cử</h3>
                        <p>{pageError}</p>
                        <button
                            type="button"
                            className="community-empty-link"
                            onClick={fetchPublicSubmissions}
                        >
                            Thử tải lại
                        </button>
                    </div>
                ) : submissions.length === 0 ? (
                    <div className="community-empty">
                        <img
                            src={FOOD_FALLBACK_IMAGE}
                            alt="Ẩm thực Việt Nam"
                            className="community-empty-image"
                        />
                        <h3>Chưa có đề cử nào được hiển thị</h3>
                        <p>
                            Hãy là người đầu tiên chia sẻ món ngon
                            và địa điểm yêu thích của bạn với cộng đồng.
                        </p>
                        <button
                            type="button"
                            className="community-empty-link"
                            onClick={openSubmissionModal}
                        >
                            Trở thành người đề cử đầu tiên →
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="community-submission-grid">
                            {currentSubmissions.map(item => (
                                <article
                                    className="community-submission-card"
                                    key={item.id}
                                >
                                    <div className="community-submission-media">
                                        <img
                                            className="community-submission-image"
                                            src={getSubmissionImage(item)}
                                            alt={item.name}
                                            loading="lazy"
                                            onError={event => {
                                                event.currentTarget.onerror = null
                                                event.currentTarget.src =
                                                    item.type === 'food'
                                                        ? FOOD_FALLBACK_IMAGE
                                                        : RESTAURANT_FALLBACK_IMAGE
                                            }}
                                        />

                                        <span className="community-submission-type">
                                            {item.type === 'food'
                                                ? 'MÓN ĂN'
                                                : 'ĐỊA ĐIỂM ẨM THỰC'}
                                        </span>
                                    </div>

                                    <div className="community-submission-content">
                                        <h3>{item.name}</h3>

                                        <p className="community-submission-location">
                                            {item.province_name || 'Chưa xác định'}
                                        </p>

                                        {item.category_name && (
                                            <span className="community-submission-category">
                                                {item.category_name}
                                            </span>
                                        )}

                                        <p className="community-submission-description">
                                            {item.description ||
                                                'Chưa có mô tả cho đề cử này.'}
                                        </p>

                                        {item.type === 'food' &&
                                            (item.price_min || item.price_max) && (
                                                <p className="community-submission-price">
                                                    {formatPrice(item.price_min) || '—'}
                                                    {' – '}
                                                    {formatPrice(item.price_max) || '—'}
                                                </p>
                                            )}

                                        {item.type === 'restaurant' && item.address && (
                                            <p className="community-submission-address">
                                                {item.address}
                                            </p>
                                        )}

                                        {item.type === 'restaurant' &&
                                            item.google_maps_url && (
                                                <a
                                                    className="community-submission-map"
                                                    href={item.google_maps_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    Xem vị trí trên bản đồ →
                                                </a>
                                            )}
                                    </div>
                                </article>
                            ))}
                        </div>

                        {/* PHÂN TRANG */}
                        {totalPages > 1 && (
                            <div className="community-pagination">
                                <button
                                    type="button"
                                    className="community-page-btn community-page-arrow"
                                    onClick={() => goToPage(currentPage - 1)}
                                    disabled={currentPage === 1}
                                    aria-label="Trang trước"
                                >
                                    ‹
                                </button>

                                {Array.from(
                                    { length: totalPages },
                                    (_, index) => index + 1
                                ).map(page => (
                                    <button
                                        type="button"
                                        key={page}
                                        className={`community-page-btn ${
                                            currentPage === page ? 'active' : ''
                                        }`}
                                        onClick={() => goToPage(page)}
                                        aria-current={
                                            currentPage === page ? 'page' : undefined
                                        }
                                    >
                                        {page}
                                    </button>
                                ))}

                                <button
                                    type="button"
                                    className="community-page-btn community-page-arrow"
                                    onClick={() => goToPage(currentPage + 1)}
                                    disabled={currentPage === totalPages}
                                    aria-label="Trang sau"
                                >
                                    ›
                                </button>
                            </div>
                        )}
                    </>
                )}
            </section>

            {/* POPUP GỬI ĐỀ CỬ */}
            {modalOpen && (
                <div
                    className="community-modal-overlay"
                    onMouseDown={event => {
                        if (event.target === event.currentTarget) {
                            closeSubmissionModal()
                        }
                    }}
                >
                    <div
                        className="community-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="community-modal-title"
                    >
                        <div className="community-modal-header">
                            <div>
                                <span>FOODTRIP COMMUNITY</span>
                                <h2 id="community-modal-title">
                                    Chia sẻ đề cử của bạn
                                </h2>
                                <p>
                                    Cùng lan tỏa những hương vị tuyệt vời
                                    đến cộng đồng.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="community-modal-close"
                                onClick={closeSubmissionModal}
                                disabled={loadingForm}
                                aria-label="Đóng popup"
                            >
                                ×
                            </button>
                        </div>

                        <div className="community-modal-body">
                            <form
                                className="community-submit-form"
                                onSubmit={handleSubmit}
                            >
                                <div className="community-form-group community-form-full">
                                    <label>
                                        Loại đề cử <span>*</span>
                                    </label>

                                    <div className="community-type-options">
                                        <button
                                            type="button"
                                            className={
                                                form.type === 'food' ? 'active' : ''
                                            }
                                            onClick={() => handleTypeChange('food')}
                                        >
                                            <span className="community-type-symbol">01</span>
                                            <span>
                                                <strong>Đề cử món ăn</strong>
                                                <small>Chia sẻ món ngon bạn yêu thích</small>
                                            </span>
                                        </button>

                                        <button
                                            type="button"
                                            className={
                                                form.type === 'restaurant'
                                                    ? 'active'
                                                    : ''
                                            }
                                            onClick={() => handleTypeChange('restaurant')}
                                        >
                                            <span className="community-type-symbol">02</span>
                                            <span>
                                                <strong>Đề cử quán ăn</strong>
                                                <small>Giới thiệu địa điểm thú vị</small>
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                <div className="community-form-grid">
                                    <div className="community-form-group">
                                        <label>
                                            {form.type === 'food'
                                                ? 'Tên món ăn'
                                                : 'Tên quán ăn'}
                                            <span> *</span>
                                        </label>

                                        <input
                                            type="text"
                                            name="name"
                                            value={form.name}
                                            onChange={handleChange}
                                            placeholder={
                                                form.type === 'food'
                                                    ? 'Ví dụ: Mì Quảng'
                                                    : 'Ví dụ: Quán mì Quảng Bà Mua'
                                            }
                                            required
                                        />
                                    </div>

                                    <div className="community-form-group">
                                        <label>
                                            Tỉnh / thành phố <span>*</span>
                                        </label>

                                        <select
                                            name="province_id"
                                            value={form.province_id}
                                            onChange={handleChange}
                                            required
                                        >
                                            <option value="">
                                                -- Chọn tỉnh / thành phố --
                                            </option>

                                            {provinces.map(province => (
                                                <option
                                                    key={province.id}
                                                    value={province.id}
                                                >
                                                    {province.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {form.type === 'food' && (
                                        <>
                                            <div className="community-form-group">
                                                <label>
                                                    Danh mục món ăn <span>*</span>
                                                </label>

                                                <select
                                                    name="category_id"
                                                    value={form.category_id}
                                                    onChange={handleChange}
                                                    required
                                                >
                                                    <option value="">
                                                        -- Chọn danh mục --
                                                    </option>

                                                    {categories.map(category => (
                                                        <option
                                                            key={category.id}
                                                            value={category.id}
                                                        >
                                                            {category.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div className="community-form-group">
                                                <label>Nguyên liệu</label>
                                                <textarea
                                                    name="ingredients"
                                                    value={form.ingredients}
                                                    onChange={handleChange}
                                                    rows="3"
                                                    placeholder="Nhập những nguyên liệu chính của món ăn..."
                                                />
                                            </div>

                                            <div className="community-form-group">
                                                <label>Giá thấp nhất (VNĐ)</label>
                                                <input
                                                    type="number"
                                                    name="price_min"
                                                    min="0"
                                                    value={form.price_min}
                                                    onChange={handleChange}
                                                    placeholder="Ví dụ: 30000"
                                                />
                                            </div>

                                            <div className="community-form-group">
                                                <label>Giá cao nhất (VNĐ)</label>
                                                <input
                                                    type="number"
                                                    name="price_max"
                                                    min="0"
                                                    value={form.price_max}
                                                    onChange={handleChange}
                                                    placeholder="Ví dụ: 50000"
                                                />
                                            </div>
                                        </>
                                    )}

                                    {form.type === 'restaurant' && (
                                        <>
                                            <div className="community-form-group community-form-full">
                                                <label>
                                                    Địa chỉ quán ăn <span>*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    name="address"
                                                    value={form.address}
                                                    onChange={handleChange}
                                                    placeholder="Nhập địa chỉ cụ thể của quán..."
                                                    required
                                                />
                                            </div>

                                            <div className="community-form-group">
                                                <label>Số điện thoại</label>
                                                <input
                                                    type="tel"
                                                    name="phone"
                                                    value={form.phone}
                                                    onChange={handleChange}
                                                    placeholder="Số điện thoại liên hệ"
                                                />
                                            </div>

                                            <div className="community-form-group">
                                                <label>Đường dẫn Google Maps</label>
                                                <input
                                                    type="url"
                                                    name="google_maps_url"
                                                    value={form.google_maps_url}
                                                    onChange={handleChange}
                                                    placeholder="https://maps.google.com/..."
                                                />
                                            </div>
                                        </>
                                    )}

                                    <div className="community-form-group community-form-full">
                                        <label>Mô tả / Lý do đề cử</label>
                                        <textarea
                                            name="description"
                                            value={form.description}
                                            onChange={handleChange}
                                            rows="4"
                                            placeholder="Chia sẻ điều khiến bạn yêu thích món ăn hoặc địa điểm này..."
                                        />
                                    </div>

                                    <div className="community-form-group community-form-full">
                                        <label>Hình ảnh minh họa</label>
                                        <input
                                            type="file"
                                            name="image"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handleChange}
                                        />
                                        <small>
                                            Chấp nhận JPG, PNG hoặc WEBP.
                                            Dung lượng tối đa 5MB.
                                        </small>
                                    </div>
                                </div>

                                {formMessage && (
                                    <div
                                        className={`community-form-message ${
                                            formSuccess ? 'success' : 'error'
                                        }`}
                                    >
                                        {formMessage}
                                    </div>
                                )}

                                <div className="community-modal-footer">
                                    <button
                                        type="button"
                                        className="community-modal-cancel"
                                        onClick={closeSubmissionModal}
                                        disabled={loadingForm}
                                    >
                                        Đóng
                                    </button>

                                    <button
                                        type="submit"
                                        className="community-submit-button"
                                        disabled={loadingForm}
                                    >
                                        {loadingForm
                                            ? 'Đang gửi đề cử...'
                                            : 'Gửi đề cử'}
                                        {!loadingForm && <span>→</span>}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </main>
    )
}

export default CommunityRecommendationsPage
