
import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import MegaMenu from './MegaMenu'
import { useAuth } from '../contexts/AuthContext'
import API from '../config/api'

// LOGO FOODTRIP
export function FoodTripLogo() {
    return (
        <Link
            to="/"
            className="logo-container"
            aria-label="FoodTrip - Trang chủ"
        >
            <svg
                className="brand-logo-mark"
                viewBox="0 0 120 140"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="Biểu tượng FoodTrip"
            >
                <defs>
                    <clipPath id="foodtrip-globe-clip">
                        <circle cx="60" cy="59" r="37" />
                    </clipPath>
                </defs>

                <path
                    d="M60 135 C48 116 13 81 13 57
                       C13 30 34 9 60 9
                       C86 9 107 30 107 57
                       C107 81 72 116 60 135Z"
                    fill="#F07850"
                />

                <circle cx="60" cy="57" r="40" fill="#FFFFFF" />

                <g clipPath="url(#foodtrip-globe-clip)">
                    <rect
                        x="20"
                        y="19"
                        width="80"
                        height="80"
                        fill="#DCEBF5"
                    />

                    <path
                        d="M17 73 L39 43 L54 63
                           L69 39 L104 76 L104 100 L17 100Z"
                        fill="#7BA9C9"
                    />

                    <path
                        d="M19 78 L43 57 L59 75
                           L77 54 L104 81 L104 101 L19 101Z"
                        fill="#17365D"
                    />

                    <path
                        d="M31 75 Q20 59 34 52
                           Q39 64 37 75
                           M34 66 Q47 52 49 63
                           Q42 73 34 75"
                        fill="#4B9667"
                    />

                    <path
                        d="M76 23 L95 46"
                        stroke="#F07850"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                    />

                    <path
                        d="M83 21 L99 42"
                        stroke="#17365D"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                    />

                    <path
                        d="M48 48 Q43 39 49 32
                           M60 44 Q55 34 62 27
                           M71 47 Q67 39 74 33"
                        fill="none"
                        stroke="#F07850"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />
                </g>

                <path
                    d="M27 76 Q60 103 93 76
                       L86 96 Q60 112 34 96Z"
                    fill="#FFFFFF"
                    stroke="#17365D"
                    strokeWidth="3"
                    strokeLinejoin="round"
                />

                <path
                    d="M34 79 Q60 94 86 79"
                    fill="none"
                    stroke="#F5BD62"
                    strokeWidth="4"
                    strokeLinecap="round"
                />

                <path
                    d="M43 83 Q51 91 59 84
                       Q68 77 77 84"
                    fill="none"
                    stroke="#F07850"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                />

                <path
                    d="M60 78 Q49 62 55 58
                       Q65 65 60 78
                       Q65 59 75 62
                       Q74 73 60 78Z"
                    fill="#4B9667"
                />

                <path
                    d="M38 100 Q60 114 82 100"
                    fill="none"
                    stroke="#17365D"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                />
            </svg>

            <span className="brand-logo-text">
                <span className="brand-logo-name">
                    Food<span>Trip</span>
                </span>

                <span className="brand-logo-tagline">
                    KHÁM PHÁ ẨM THỰC VIỆT
                </span>
            </span>
        </Link>
    )
}

// CHUẨN HÓA CHỮ TÌM KIẾM
function normalizeText(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim()
}

// HEADER
function Header() {
    const [menuOpen, setMenuOpen] = useState(false)

    const [searchText, setSearchText] = useState('')
    const [foods, setFoods] = useState([])
    const [searchOpen, setSearchOpen] = useState(false)
    const [searchLoading, setSearchLoading] = useState(false)

    const searchRef = useRef(null)

    const { pathname, hash } = useLocation()
    const navigate = useNavigate()

    const {
        user,
        openLogin,
        openRegister,
        logout
    } = useAuth()

    // ĐÓNG KẾT QUẢ KHI BẤM BÊN NGOÀI
    useEffect(() => {
        const handleClickOutside = event => {
            if (
                searchRef.current &&
                !searchRef.current.contains(event.target)
            ) {
                setSearchOpen(false)
            }
        }

        document.addEventListener('mousedown', handleClickOutside)

        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
        }
    }, [])

    // TẢI DANH SÁCH MÓN ĂN
    useEffect(() => {
        const controller = new AbortController()

        async function loadFoods() {
            try {
                setSearchLoading(true)

                const response = await fetch(
                    `${API}/foods.php`,
                    {
                        headers: {
                            Accept: 'application/json'
                        },
                        signal: controller.signal
                    }
                )

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`)
                }

                const result = await response.json()

                if (result.success === false) {
                    throw new Error(
                        result.message || 'Không thể tải món ăn.'
                    )
                }

                const data = Array.isArray(result.data)
                    ? result.data
                    : Array.isArray(result.data?.foods)
                        ? result.data.foods
                        : []

                setFoods(data)

                console.log('FoodTrip - Danh sách món ăn:', data)
            } catch (error) {
                if (error.name !== 'AbortError') {
                    console.error('FoodTrip search error:', error)
                }
            } finally {
                if (!controller.signal.aborted) {
                    setSearchLoading(false)
                }
            }
        }

        loadFoods()

        return () => controller.abort()
    }, [])

    // ĐÓNG MENU KHI CHUYỂN TRANG
    useEffect(() => {
        setMenuOpen(false)
        setSearchOpen(false)
    }, [pathname, hash])

    // CUỘN ĐẾN SECTION TRANG CHỦ
    useEffect(() => {
        if (pathname !== '/' || !hash) return

        const targetId = decodeURIComponent(hash.slice(1))

        const timeoutId = setTimeout(() => {
            const target = document.getElementById(targetId)

            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                })
            }
        }, 100)

        return () => clearTimeout(timeoutId)
    }, [pathname, hash])

    // LỌC KẾT QUẢ TÌM KIẾM
    const searchResults = searchText.trim()
        ? foods.filter(food => {
            const keyword = normalizeText(searchText)

            return (
                normalizeText(food.name).includes(keyword) ||
                normalizeText(
                    food.province_name || food.province
                ).includes(keyword) ||
                normalizeText(food.category_name).includes(keyword)
            )
        }).slice(0, 6)
        : []

    // CHỌN MÓN ĂN
    const handleSelectFood = food => {
        console.log('Món ăn được chọn:', food)
        console.log('Slug:', food?.slug)

        if (!food?.slug) {
            alert('Món ăn này chưa có slug trong dữ liệu!')
            return
        }

        setSearchText('')
        setSearchOpen(false)

        navigate(`/mon-an/${encodeURIComponent(food.slug)}`)
    }

    // TÌM KIẾM KHI NHẤN ENTER
    const handleSearchSubmit = event => {
        event.preventDefault()

        if (!searchText.trim()) return

        if (searchResults.length > 0) {
            handleSelectFood(searchResults[0])
        }
    }

    // TRẠNG THÁI MENU
    const exploreActive =
        pathname === '/' &&
        hash === '#quan-an-noi-bat'

    const regionActive =
        pathname.startsWith('/dac-san') ||
        (
            pathname === '/' &&
            hash === '#vung-mien'
        )

    const aiActive = pathname === '/ai-goi-y'

    // KIỂM TRA ADMIN
    const isAdmin =
        user &&
        String(user.role || '').toLowerCase() === 'admin'

    return (
        <>
            <header className="site-header">
                <div className="header-left">
                    <FoodTripLogo />
                </div>

                {/* MENU ĐIỀU HƯỚNG */}
                <nav className="header-main-nav">
                    <Link
                        to="/#quan-an-noi-bat"
                        className={`nav-link ${exploreActive ? 'active' : ''}`}
                    >
                        Khám phá
                    </Link>

                    <Link
                        to="/#vung-mien"
                        className={`nav-link ${regionActive ? 'active' : ''}`}
                    >
                        Đặc sản
                    </Link>

                    <Link
                        to="/ai-goi-y"
                        className={`nav-link ${aiActive ? 'active' : ''}`}
                    >
                        <span className="ai-icon">✦</span>
                        AI gợi ý
                    </Link>
                </nav>

                {/* KHU VỰC TÀI KHOẢN */}
                <div className="header-right">

                    {/* TÌM KIẾM */}
                    <div
                        className="header-search-wrapper"
                        ref={searchRef}
                    >
                        <form
                            className="header-search-compact"
                            onSubmit={handleSearchSubmit}
                        >
                            <span className="search-icon">⌕</span>

                            <input
                                type="text"
                                placeholder="Tìm món ăn..."
                                aria-label="Tìm kiếm món ăn"
                                value={searchText}
                                onChange={event => {
                                    setSearchText(event.target.value)
                                    setSearchOpen(true)
                                }}
                                onFocus={() => setSearchOpen(true)}
                                onKeyDown={event => {
                                    if (event.key === 'Escape') {
                                        setSearchOpen(false)
                                    }
                                }}
                            />

                            {searchText && (
                                <button
                                    type="button"
                                    className="search-clear-button"
                                    onClick={() => {
                                        setSearchText('')
                                        setSearchOpen(true)
                                    }}
                                    aria-label="Xóa từ khóa"
                                >
                                    ×
                                </button>
                            )}
                        </form>

                        {searchOpen && searchText.trim() && (
                            <div className="header-search-dropdown">
                                {searchLoading ? (
                                    <div className="search-message">
                                        Đang tải dữ liệu...
                                    </div>
                                ) : searchResults.length > 0 ? (
                                    <>
                                        <div className="search-dropdown-heading">
                                            KẾT QUẢ TÌM KIẾM
                                        </div>

                                        {searchResults.map((food, index) => (
                                            <button
                                                type="button"
                                                className="search-result-item"
                                                key={food.id || food.slug || index}
                                                onClick={() => handleSelectFood(food)}
                                            >
                                                <span className="search-result-icon">
                                                    🍜
                                                </span>

                                                <span className="search-result-info">
                                                    <strong>{food.name}</strong>

                                                    <small>
                                                        {food.province_name ||
                                                            food.province ||
                                                            'Đặc sản Việt Nam'}
                                                    </small>
                                                </span>

                                                <span className="search-result-arrow">
                                                    →
                                                </span>
                                            </button>
                                        ))}
                                    </>
                                ) : (
                                    <div className="search-message">
                                        Không tìm thấy món ăn phù hợp.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* TÀI KHOẢN */}
                    {user ? (
                        <div className="header-user-actions">
                            <span className="user-icon">♙</span>

                            <span className="header-user-name">
                                {user.full_name}
                            </span>

                            {isAdmin && (
                                <Link
                                    to="/admin"
                                    className="btn-admin-dashboard"
                                    title="Đi đến trang quản trị"
                                >
                                    <span>▦</span>
                                    Dashboard Admin
                                </Link>
                            )}

                            <button
                                type="button"
                                className="btn-login-pill"
                                onClick={logout}
                            >
                                Đăng xuất
                            </button>
                        </div>
                    ) : (
                        <div className="header-auth-actions">
                            <button
                                type="button"
                                className="btn-login-pill"
                                onClick={() => openLogin()}
                            >
                                <span className="user-icon">♙</span>
                                <span>Đăng nhập</span>
                            </button>

                            <button
                                type="button"
                                className="btn-register-pill"
                                onClick={openRegister}
                            >
                                Đăng ký
                            </button>
                        </div>
                    )}

                    {/* NÚT MENU */}
                    <button
                        className={`hamburger-btn ${menuOpen ? 'is-open' : ''}`}
                        type="button"
                        onClick={() => setMenuOpen(prev => !prev)}
                        aria-label={
                            menuOpen ? 'Đóng menu' : 'Mở menu'
                        }
                        aria-expanded={menuOpen}
                        aria-controls="foodtrip-mega-menu"
                    >
                        {menuOpen ? '✕' : '☰'}
                    </button>
                </div>
            </header>

            {/* MEGA MENU */}
            <div
                id="foodtrip-mega-menu"
                className={
                    menuOpen
                        ? 'mega-menu-container is-open'
                        : 'mega-menu-container'
                }
            >
                <MegaMenu isOpen={menuOpen} />
            </div>
        </>
    )
}

export default Header
