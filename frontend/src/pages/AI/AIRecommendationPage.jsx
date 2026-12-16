
import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import API_BASE_URL from '../../config/api'
import './AIRecommendationPage.css'

const API_URL = `${API_BASE_URL}/ai-chat.php`

const BACKEND_BASE = API_BASE_URL.replace(/\/api\/?$/, '')

const FOOD_IMAGE_BASE = `${BACKEND_BASE}/uploads/foods/`

const RESTAURANT_IMAGE_BASE = `${BACKEND_BASE}/uploads/restaurants/`

// Ảnh robot FoodTrip AI
const ROBOT_IMAGE = '/assets/images/ai-robot-new.png'

function RobotAvatar({ className = '' }) {
    return (
        <img
            src={ROBOT_IMAGE}
            alt="FoodTrip AI Robot"
            className={`ai-robot-image ${className}`}
        />
    )
}

const topics = [
    {
        icon: '🍜',
        title: 'Khám phá đặc sản',
        description: 'Tìm hiểu những món ăn đặc trưng của ba miền.',
        prompt: 'Gợi ý cho tôi những món đặc sản nổi tiếng của Việt Nam.'
    },
    {
        icon: '🗺️',
        title: 'Ẩm thực theo vùng miền',
        description: 'Khám phá hương vị đặc trưng từng vùng.',
        prompt: 'Giới thiệu cho tôi ẩm thực miền Bắc, miền Trung và miền Nam.'
    },
    {
        icon: '🍲',
        title: 'Tìm món ăn yêu thích',
        description: 'Khám phá món ăn phù hợp với sở thích của bạn.',
        prompt: 'Tôi muốn tìm một món ăn ngon để thưởng thức.'
    },
    {
        icon: '🥢',
        title: 'Văn hóa ẩm thực',
        description: 'Tìm hiểu câu chuyện và nét văn hóa sau mỗi món ăn.',
        prompt: 'Kể cho tôi nghe về văn hóa ẩm thực Việt Nam.'
    }
]

function getImageUrl(image, type = 'food') {
    if (!image || typeof image !== 'string') return null

    const cleanImage = image.trim()

    if (!cleanImage) return null

    if (
        cleanImage.startsWith('http://') ||
        cleanImage.startsWith('https://') ||
        cleanImage.startsWith('data:')
    ) {
        return cleanImage
    }

    if (cleanImage.startsWith('/')) {
        return `${BACKEND_BASE}${cleanImage}`
    }

    if (cleanImage.includes('uploads/')) {
        return `${BACKEND_BASE}/${cleanImage.replace(/^\/+/, '')}`
    }

    if (type === 'food') {
        return FOOD_IMAGE_BASE + cleanImage
    }

    return RESTAURANT_IMAGE_BASE + cleanImage
}

function formatPrice(price) {
    if (price === null || price === undefined || price === '') {
        return 'Chưa có thông tin giá'
    }

    return Number(price).toLocaleString('vi-VN') + ' đ'
}

function ResultCards({ cards = [] }) {
    if (!cards.length) return null

    return (
        <div className="ai-result-cards">
            {cards.map((card, index) => {
                const isFood = card.type === 'food'

                const imageUrl = getImageUrl(
                    card.image,
                    isFood ? 'food' : 'restaurant'
                )

                return (
                    <article
                        className="ai-result-card"
                        key={`${card.type}-${card.id}-${index}`}
                    >
                        <Link
                            to={card.url || '#'}
                            className="ai-result-image-link"
                            onClick={e => {
                                if (!card.url) e.preventDefault()
                            }}
                        >
                            {imageUrl ? (
                                <img
                                    src={imageUrl}
                                    alt={card.name || 'Ảnh món ăn'}
                                    className="ai-result-image"
                                    onError={e => {
                                        e.currentTarget.style.display = 'none'

                                        const placeholder =
                                            e.currentTarget.parentElement
                                                ?.querySelector('.ai-result-image-placeholder')

                                        if (placeholder) {
                                            placeholder.style.display = 'flex'
                                        }
                                    }}
                                />
                            ) : null}

                            <div
                                className="ai-result-image-placeholder"
                                style={{
                                    display: imageUrl ? 'none' : 'flex'
                                }}
                            >
                                {isFood ? '🍜' : '🏡'}
                            </div>
                        </Link>

                        <div className="ai-result-info">
                            <span className="ai-result-type">
                                {isFood ? 'MÓN ĂN' : 'NHÀ HÀNG'}
                            </span>

                            <h4>{card.name}</h4>

                            {isFood ? (
                                <p className="ai-result-description">
                                    {card.description ||
                                        'Khám phá thông tin chi tiết về món ăn này.'}
                                </p>
                            ) : (
                                <>
                                    {card.address && (
                                        <p className="ai-result-address">
                                            📍 {card.address}
                                        </p>
                                    )}

                                    {card.food_name && (
                                        <p className="ai-result-description">
                                            Món phục vụ: {card.food_name}
                                        </p>
                                    )}

                                    {card.food_price !== null &&
                                        card.food_price !== undefined && (
                                            <p className="ai-result-price">
                                                {formatPrice(card.food_price)}
                                            </p>
                                        )}
                                </>
                            )}

                            {card.url && (
                                <Link
                                    to={card.url}
                                    className="ai-result-detail-link"
                                >
                                    Xem chi tiết
                                    <span>→</span>
                                </Link>
                            )}
                        </div>
                    </article>
                )
            })}
        </div>
    )
}

function AIRecommendationPage() {
    const { user, openLogin } = useAuth()

    const [message, setMessage] = useState('')
    const [messages, setMessages] = useState([])
    const [isLoading, setIsLoading] = useState(false)

    const chatMessagesRef = useRef(null)

    useEffect(() => {
        const chatBox = chatMessagesRef.current

        if (!chatBox) return

        chatBox.scrollTo({
            top: chatBox.scrollHeight,
            behavior: 'smooth'
        })
    }, [messages, isLoading])

    const handleSend = async (content = message) => {
        const text = content.trim()

        if (!text || isLoading) return

        if (!user) {
            openLogin()
            return
        }

        const userMessage = {
            id: `${Date.now()}-user`,
            role: 'user',
            content: text
        }

        const conversation = [
            ...messages,
            userMessage
        ].slice(-16)

        setMessages(conversation)
        setMessage('')
        setIsLoading(true)

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    message: text,
                    conversation: conversation.map(item => ({
                        role: item.role,
                        content: item.content
                    }))
                })
            })

            const result = await response.json()

            if (!response.ok || result.success !== true) {
                throw new Error(
                    result.message || `Lỗi máy chủ (${response.status})`
                )
            }

            const answer = result.data?.answer

            if (!answer) {
                throw new Error('API không trả về nội dung câu trả lời.')
            }

            setMessages(prev => [
                ...prev,
                {
                    id: `${Date.now()}-ai`,
                    role: 'assistant',
                    content: answer,
                    cards: result.data?.cards || []
                }
            ])

        } catch (error) {
            console.error('FoodTrip AI error:', error)

            setMessages(prev => [
                ...prev,
                {
                    id: `${Date.now()}-error`,
                    role: 'assistant',
                    content: error instanceof TypeError
                        ? 'Không thể kết nối đến máy chủ FoodTrip. Hãy kiểm tra XAMPP và kết nối mạng.'
                        : error.message,
                    cards: []
                }
            ])
        } finally {
            setIsLoading(false)
        }
    }

    const handleTopicClick = prompt => {
        handleSend(prompt)
    }

    return (
        <main className="ai-recommendation-page">
            <div className="ai-page-container">

                <div className="ai-page-heading">
                    <span className="ai-heading-label">
                        FOODTRIP AI
                    </span>

                    <h1>
                        Khám phá ẩm thực cùng <span>AI</span>
                    </h1>

                    <p>
                        Người bạn đồng hành giúp bạn khám phá những hương vị
                        đặc sắc và văn hóa ẩm thực Việt Nam.
                    </p>
                </div>

                {!user ? (
                    <div className="ai-guest-layout">

                        <section className="ai-login-panel">
                            <div className="ai-login-icon">
                                <RobotAvatar />
                            </div>

                            <span className="ai-panel-label">
                                TRỢ LÝ ẨM THỰC FOODTRIP
                            </span>

                            <h2>
                                Bắt đầu hành trình khám phá của bạn
                            </h2>

                            <p>
                                Đăng nhập để trải nghiệm không gian tư vấn
                                ẩm thực và lưu lại những khám phá yêu thích.
                            </p>

                            <button
                                className="ai-primary-button"
                                onClick={openLogin}
                            >
                                Đăng nhập để trải nghiệm
                            </button>

                            <span className="ai-login-note">
                                Bạn cần đăng nhập để sử dụng tính năng AI.
                            </span>
                        </section>

                        <section className="ai-discover-panel">
                            <div className="ai-section-heading">
                                <div>
                                    <span>KHÁM PHÁ</span>
                                    <h2>Bạn muốn tìm hiểu điều gì?</h2>
                                </div>
                            </div>

                            <div className="ai-topic-grid">
                                {topics.map(topic => (
                                    <button
                                        className="ai-topic-card"
                                        key={topic.title}
                                        onClick={() => handleTopicClick(topic.prompt)}
                                    >
                                        <span className="ai-topic-icon">
                                            {topic.icon}
                                        </span>

                                        <strong>{topic.title}</strong>

                                        <p>{topic.description}</p>

                                        <span className="ai-topic-arrow">
                                            →
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </section>

                    </div>
                ) : (
                    <div className="ai-user-layout">

                        <section className="ai-chat-panel">

                            <div className="ai-chat-header">
                                <div className="ai-chat-avatar">
                                    <RobotAvatar />
                                </div>

                                <div>
                                    <h2>FoodTrip AI</h2>
                                    <span>Trợ lý khám phá ẩm thực</span>
                                </div>
                            </div>

                            <div
                                className="ai-chat-messages"
                                ref={chatMessagesRef}
                            >

                                {messages.length === 0 ? (
                                    <div className="ai-chat-empty">
                                        <div className="ai-empty-icon">
                                            <RobotAvatar />
                                        </div>

                                        <h3>
                                            Xin chào {user.full_name || 'bạn'}!
                                        </h3>

                                        <p>
                                            Hôm nay bạn muốn khám phá món ngon
                                            hay tìm hiểu về vùng miền nào?
                                        </p>

                                        <span>
                                            Hãy chọn một chủ đề hoặc nhập
                                            câu hỏi bên dưới.
                                        </span>
                                    </div>
                                ) : (
                                    messages.map(item => (
                                        item.role === 'user' ? (
                                            <div
                                                className="ai-message-row"
                                                key={item.id}
                                            >
                                                <div className="ai-user-message">
                                                    {item.content}
                                                </div>
                                            </div>
                                        ) : (
                                            <div
                                                className="ai-coming-soon-message"
                                                key={item.id}
                                            >
                                                <div className="ai-coming-soon-avatar">
                                                    <RobotAvatar />
                                                </div>

                                                <div className="ai-assistant-content">
                                                    <strong>FoodTrip AI</strong>
                                                    <p>{item.content}</p>

                                                    <ResultCards
                                                        cards={item.cards}
                                                    />
                                                </div>
                                            </div>
                                        )
                                    ))
                                )}

                                {isLoading && (
                                    <div className="ai-coming-soon-message">
                                        <div className="ai-coming-soon-avatar">
                                            <RobotAvatar />
                                        </div>

                                        <div>
                                            <strong>FoodTrip AI</strong>
                                            <p>Đang suy nghĩ...</p>
                                        </div>
                                    </div>
                                )}

                            </div>

                            <div className="ai-chat-input">
                                <input
                                    type="text"
                                    placeholder="Nhập câu hỏi về ẩm thực..."
                                    value={message}
                                    disabled={isLoading}
                                    onChange={e => setMessage(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter') {
                                            handleSend()
                                        }
                                    }}
                                />

                                <button
                                    onClick={() => handleSend()}
                                    disabled={!message.trim() || isLoading}
                                    aria-label="Gửi câu hỏi"
                                >
                                    ↑
                                </button>
                            </div>

                            <p className="ai-chat-disclaimer">
                                Câu trả lời được cung cấp bởi FoodTrip AI.
                            </p>

                        </section>

                        <aside className="ai-topic-panel">

                            <div className="ai-section-heading">
                                <span>GỢI Ý KHÁM PHÁ</span>

                                <h2>Chủ đề dành cho bạn</h2>

                                <p>
                                    Chọn một chủ đề để bắt đầu cuộc trò chuyện.
                                </p>
                            </div>

                            <div className="ai-topic-list">
                                {topics.map(topic => (
                                    <button
                                        className="ai-topic-row"
                                        key={topic.title}
                                        onClick={() => handleTopicClick(topic.prompt)}
                                        disabled={isLoading}
                                    >
                                        <span className="ai-topic-icon">
                                            {topic.icon}
                                        </span>

                                        <span className="ai-topic-text">
                                            <strong>{topic.title}</strong>
                                            <small>{topic.description}</small>
                                        </span>

                                        <span className="ai-topic-arrow">
                                            →
                                        </span>
                                    </button>
                                ))}
                            </div>

                        </aside>

                    </div>
                )}

            </div>
        </main>
    )
}

export default AIRecommendationPage
