
import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import API from '../../config/api'
import './ChatbotWidget.css'

const API_URL = `${API}/ai-chat.php`
const ROBOT_IMAGE = '/assets/images/ai-robot-new.png'

function RobotAvatar({ className = '' }) {
    return (
        <img
            src={ROBOT_IMAGE}
            alt="FoodTrip AI Robot"
            className={`foodtrip-ai-robot ${className}`}
        />
    )
}

function ChatbotWidget() {
    const { user, openLogin } = useAuth()

    const [isOpen, setIsOpen] = useState(false)
    const [message, setMessage] = useState('')
    const [messages, setMessages] = useState([])
    const [isLoading, setIsLoading] = useState(false)

    const conversationEndRef = useRef(null)
    const searchRef = useRef(null)

    // TỰ ĐỘNG CUỘN XUỐNG TIN NHẮN MỚI NHẤT
    useEffect(() => {
        if (isOpen && conversationEndRef.current) {
            conversationEndRef.current.scrollIntoView({
                behavior: 'smooth',
                block: 'end'
            })
        }
    }, [messages, isLoading, isOpen])

    // GỬI TIN NHẮN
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
                throw new Error(
                    'API không trả về nội dung câu trả lời.'
                )
            }

            setMessages(prev => [
                ...prev,
                {
                    id: `${Date.now()}-ai`,
                    role: 'assistant',
                    content: answer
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
                        : error.message
                }
            ])
        } finally {
            setIsLoading(false)
        }
    }

    // MỞ CHATBOT
    const handleOpenChat = () => {
        if (!user) {
            openLogin()
            return
        }

        setIsOpen(true)
    }

    // ĐÓNG CHATBOT
    const handleCloseChat = () => {
        setIsOpen(false)
    }

    return (
        <div className="chatbot-widget">

            {isOpen && (
                <div className="chatbot-popup">

                    {/* HEADER */}
                    <div className="chatbot-header">

                        <div className="chatbot-header-info">
                            <div className="chatbot-avatar">
                                <RobotAvatar />
                            </div>

                            <div>
                                <h3>FoodTrip AI</h3>
                                <span>
                                    <i className="chatbot-online-dot"></i>
                                    Trợ lý khám phá ẩm thực
                                </span>
                            </div>
                        </div>

                        <button
                            className="chatbot-close"
                            type="button"
                            onClick={handleCloseChat}
                            aria-label="Đóng chatbot"
                        >
                            ×
                        </button>
                    </div>

                    {/* BODY */}
                    <div className="chatbot-body">

                        {messages.length === 0 ? (
                            <div className="chatbot-welcome">

                                <div className="chatbot-welcome-icon">
                                    <RobotAvatar />
                                </div>

                                <span className="chatbot-welcome-label">
                                    FOODTRIP AI ASSISTANT
                                </span>

                                <h4>
                                    Xin chào {user?.full_name || 'bạn'}!
                                </h4>

                                <p>
                                    Mình là trợ lý ẩm thực của FoodTrip.
                                    Hãy để mình giúp bạn khám phá những món ăn
                                    ngon và đặc sản thú vị trên khắp Việt Nam nhé!
                                </p>

                                <div className="chatbot-suggestions">
                                    <div>
                                        Gợi ý món ăn theo sở thích
                                    </div>

                                    <div>
                                        Tìm hiểu đặc sản theo vùng miền
                                    </div>

                                    <div>
                                        Khám phá văn hóa ẩm thực Việt
                                    </div>
                                </div>

                                <span className="chatbot-status">
                                    Hãy nhập câu hỏi để bắt đầu trò chuyện.
                                </span>

                            </div>
                        ) : (
                            <div className="chatbot-conversation">

                                {messages.map(item => (
                                    item.role === 'user' ? (
                                        <div
                                            className="chatbot-message-row"
                                            key={item.id}
                                        >
                                            <div className="chatbot-user-message">
                                                {item.content}
                                            </div>
                                        </div>
                                    ) : (
                                        <div
                                            className="chatbot-ai-message"
                                            key={item.id}
                                        >
                                            <div className="chatbot-ai-message-avatar">
                                                <RobotAvatar />
                                            </div>

                                            <div className="chatbot-ai-message-content">
                                                <strong>FoodTrip AI</strong>
                                                <p>{item.content}</p>
                                            </div>
                                        </div>
                                    )
                                ))}

                                {isLoading && (
                                    <div className="chatbot-ai-message">
                                        <div className="chatbot-ai-message-avatar">
                                            <RobotAvatar />
                                        </div>

                                        <div className="chatbot-ai-message-content">
                                            <strong>FoodTrip AI</strong>
                                            <p className="chatbot-typing">
                                                Đang suy nghĩ...
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <div ref={conversationEndRef} />

                            </div>
                        )}

                    </div>

                    {/* INPUT */}
                    <div className="chatbot-input">
                        <input
                            type="text"
                            placeholder="Nhập câu hỏi của bạn..."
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
                            type="button"
                            onClick={() => handleSend()}
                            disabled={!message.trim() || isLoading}
                            aria-label="Gửi tin nhắn"
                        >
                            ↑
                        </button>
                    </div>

                    {/* FOOTER */}
                    <div className="chatbot-footer">
                        <Link
                            to="/ai-goi-y"
                            onClick={() => setIsOpen(false)}
                        >
                            Mở không gian AI đầy đủ →
                        </Link>
                    </div>

                </div>
            )}

            {/* NÚT CHATBOT NỔI */}
            {!isOpen && (
                <button
                    className="chatbot-toggle"
                    type="button"
                    onClick={handleOpenChat}
                    aria-label="Mở FoodTrip AI"
                >
                    <RobotAvatar className="chatbot-toggle-robot" />
                </button>
            )}

        </div>
    )
}

export default ChatbotWidget
