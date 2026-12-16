
import { useState, useEffect, useRef } from 'react'
import API from '../../config/api'
import { useAuth } from '../../contexts/AuthContext'
import './AuthModal.css'



const GOOGLE_CLIENT_ID =
    '461316697019-tobp5mrksvkju755r01m5nbkssprmjrj.apps.googleusercontent.com'

function AuthModal() {
    const {
        showAuth,
        authMode,
        setAuthMode,
        closeAuth,
        login
    } = useAuth()

    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [phone, setPhone] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [otp, setOtp] = useState('')

    const [step, setStep] = useState('auth')
    const [loading, setLoading] = useState(false)
    const [googleLoading, setGoogleLoading] = useState(false)
    const [error, setError] = useState('')
    const [success, setSuccess] = useState('')
    const [resendCountdown, setResendCountdown] = useState(0)

    const googleButtonRef = useRef(null)

    // Đếm ngược thời gian gửi lại OTP
    useEffect(() => {
        if (resendCountdown <= 0) return

        const timer = setTimeout(() => {
            setResendCountdown(prev => prev - 1)
        }, 1000)

        return () => clearTimeout(timer)
    }, [resendCountdown])

    // Khởi tạo đăng nhập Google
    useEffect(() => {
        if (!showAuth || !googleButtonRef.current || step !== 'auth') return

        const script = document.getElementById('google-identity-script')

        const initializeGoogle = () => {
            if (!window.google?.accounts?.id || !googleButtonRef.current) {
                return
            }

            googleButtonRef.current.innerHTML = ''

            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: handleGoogleCredential
            })

            window.google.accounts.id.renderButton(
                googleButtonRef.current,
                {
                    theme: 'outline',
                    size: 'large',
                    shape: 'pill',
                    text: 'continue_with',
                    width: 320,
                    locale: 'vi'
                }
            )
        }

        function handleGoogleCredential(response) {
            loginWithGoogle(response.credential)
        }

        async function loginWithGoogle(credential) {
            setError('')
            setSuccess('')
            setGoogleLoading(true)

            try {
                const response = await fetch(`${API}/google-login.php`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ credential })
                })

                const result = await response.json()

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || 'Đăng nhập Google thất bại'
                    )
                }

                login(result.data)

            } catch (err) {
                setError(err.message || 'Không thể đăng nhập bằng Google')
            } finally {
                setGoogleLoading(false)
            }
        }

        if (window.google?.accounts?.id) {
            initializeGoogle()
        } else if (script) {
            script.addEventListener('load', initializeGoogle)
        }

        return () => {
            if (script) {
                script.removeEventListener('load', initializeGoogle)
            }
        }
    }, [showAuth, login, step])

    if (!showAuth) return null

    // Xóa dữ liệu biểu mẫu
    const resetForm = () => {
        setFullName('')
        setEmail('')
        setPhone('')
        setPassword('')
        setConfirmPassword('')
        setOtp('')
        setStep('auth')
        setError('')
        setSuccess('')
        setResendCountdown(0)
    }

    // Chuyển chế độ đăng nhập / đăng ký
    const switchMode = (mode) => {
        resetForm()
        setAuthMode(mode)
    }

    // Đăng ký hoặc đăng nhập
    const handleSubmit = async (e) => {
        e.preventDefault()

        setError('')
        setSuccess('')

        if (authMode === 'register') {
            if (password !== confirmPassword) {
                setError('Mật khẩu nhập lại không khớp')
                return
            }

            const vietnamPhoneRegex = /^0[0-9]{9}$/

            if (!vietnamPhoneRegex.test(phone.trim())) {
                setError('Số điện thoại không hợp lệ. Vui lòng nhập số điện thoại Việt Nam.')
                return
            }
        }

        setLoading(true)

        try {
            const endpoint = authMode === 'register'
                ? 'register.php'
                : 'login.php'

            const body = authMode === 'register'
                ? {
                    full_name: fullName.trim(),
                    email: email.trim(),
                    phone: phone.trim(),
                    password,
                    confirm_password: confirmPassword
                }
                : {
                    email: email.trim(),
                    password
                }

            const response = await fetch(`${API}/${endpoint}`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Có lỗi xảy ra')
            }

            if (authMode === 'register') {
                setStep('otp')
                setPassword('')
                setConfirmPassword('')
                setOtp('')
                setResendCountdown(60)
                setSuccess('Mã xác minh đã được gửi đến email của bạn.')
            } else {
                login(result.data)
            }

        } catch (err) {
            setError(err.message || 'Không thể kết nối máy chủ')
        } finally {
            setLoading(false)
        }
    }

    // Xác minh OTP đăng ký
    const handleVerifyOtp = async (e) => {
        e.preventDefault()

        setError('')
        setSuccess('')

        if (!/^[0-9]{6}$/.test(otp.trim())) {
            setError('Vui lòng nhập mã OTP gồm 6 chữ số')
            return
        }

        setLoading(true)

        try {
            const response = await fetch(`${API}/verify-email.php`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email.trim(),
                    otp: otp.trim()
                })
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Xác minh email thất bại')
            }

            setSuccess('Xác minh email thành công! Bạn có thể đăng nhập.')
            setOtp('')
            setResendCountdown(0)

            setTimeout(() => {
                resetForm()
                setAuthMode('login')
            }, 1500)

        } catch (err) {
            setError(err.message || 'Không thể xác minh email')
        } finally {
            setLoading(false)
        }
    }

    // Gửi lại OTP xác minh đăng ký
    const handleResendRegisterOtp = async () => {
        if (loading || resendCountdown > 0) return

        setError('')
        setSuccess('')
        setLoading(true)

        try {
            const response = await fetch(`${API}/resend-register-otp.php`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email.trim()
                })
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                const remaining = result.data?.remaining_seconds

                if (remaining) {
                    setResendCountdown(remaining)
                }

                throw new Error(
                    result.message || 'Không thể gửi lại mã OTP'
                )
            }

            setOtp('')
            setResendCountdown(result.data?.resend_after || 60)

            setSuccess(
                'Đã gửi mã OTP mới đến email của bạn. Vui lòng kiểm tra hộp thư.'
            )

        } catch (err) {
            setError(err.message || 'Không thể gửi lại mã OTP')
        } finally {
            setLoading(false)
        }
    }

    // Yêu cầu gửi OTP đặt lại mật khẩu
    const handleForgotPassword = async (e) => {
        e.preventDefault()

        setError('')
        setSuccess('')

        if (!email.trim()) {
            setError('Vui lòng nhập địa chỉ email')
            return
        }

        setLoading(true)

        try {
            const response = await fetch(`${API}/forgot-password.php`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email.trim()
                })
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Không thể gửi mã OTP')
            }

            setOtp('')
            setPassword('')
            setConfirmPassword('')
            setStep('reset')
            setResendCountdown(60)

            setSuccess(
                'Nếu email hợp lệ, mã OTP sẽ được gửi đến hộp thư của bạn.'
            )

        } catch (err) {
            setError(err.message || 'Không thể kết nối máy chủ')
        } finally {
            setLoading(false)
        }
    }

    // Gửi lại OTP đặt lại mật khẩu
    const handleResendOtp = async () => {
        if (loading || resendCountdown > 0) return

        setError('')
        setSuccess('')
        setLoading(true)

        try {
            const response = await fetch(`${API}/forgot-password.php`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email.trim()
                })
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Không thể gửi lại mã OTP')
            }

            setOtp('')
            setResendCountdown(60)

            setSuccess(
                'Yêu cầu gửi lại OTP đã được tiếp nhận. Vui lòng kiểm tra email.'
            )

        } catch (err) {
            setError(err.message || 'Không thể gửi lại mã OTP')
        } finally {
            setLoading(false)
        }
    }

    // Đặt lại mật khẩu
    const handleResetPassword = async (e) => {
        e.preventDefault()

        setError('')
        setSuccess('')

        if (!/^[0-9]{6}$/.test(otp.trim())) {
            setError('Vui lòng nhập mã OTP gồm 6 chữ số')
            return
        }

        if (password.length < 8) {
            setError('Mật khẩu phải có ít nhất 8 ký tự')
            return
        }

        if (password !== confirmPassword) {
            setError('Mật khẩu xác nhận không khớp')
            return
        }

        setLoading(true)

        try {
            const response = await fetch(`${API}/reset-password.php`, {
                method: 'POST',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email.trim(),
                    otp: otp.trim(),
                    password,
                    confirm_password: confirmPassword
                })
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Đặt lại mật khẩu thất bại')
            }

            setPassword('')
            setConfirmPassword('')
            setOtp('')
            setStep('auth')
            setAuthMode('login')
            setResendCountdown(0)
            setError('')
            setSuccess('Đặt lại mật khẩu thành công! Hãy đăng nhập bằng mật khẩu mới.')

        } catch (err) {
            setError(err.message || 'Không thể đặt lại mật khẩu')
        } finally {
            setLoading(false)
        }
    }

    // Quay lại màn hình đăng nhập
    const backToLogin = () => {
        setStep('auth')
        setAuthMode('login')
        setPassword('')
        setConfirmPassword('')
        setOtp('')
        setError('')
        setSuccess('')
        setResendCountdown(0)
    }

    return (
        <div className="auth-overlay" onClick={closeAuth}>
            <div
                className="auth-modal"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    className="auth-close"
                    onClick={closeAuth}
                    type="button"
                >
                    ×
                </button>

                <div className="auth-brand">
                    <img
                        src="/images/logo-foodtrip.png"
                        alt="FoodTrip Logo"
                    />
                </div>

                {/* XÁC MINH EMAIL ĐĂNG KÝ */}
                {step === 'otp' && (
                    <>
                        <h3>Xác minh email</h3>

                        <p className="auth-description">
                            Chúng tôi đã gửi mã OTP gồm 6 chữ số đến:
                            <br />
                            <strong>{email}</strong>
                        </p>

                        <form onSubmit={handleVerifyOtp}>
                            <div className="auth-field">
                                <label>Mã xác minh OTP</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="Nhập mã 6 chữ số"
                                    value={otp}
                                    onChange={(e) =>
                                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                                    }
                                    maxLength={6}
                                    required
                                />
                            </div>

                            {error && (
                                <div className="auth-message error">
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="auth-message success">
                                    {success}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={loading}
                            >
                                {loading ? 'Đang xác minh...' : 'Xác minh email'}
                            </button>
                        </form>

                        {/* GỬI LẠI OTP ĐĂNG KÝ */}
                        <div className="auth-resend-wrapper">
                            <span>Chưa nhận được mã OTP?</span>

                            <button
                                type="button"
                                className="auth-resend-button"
                                onClick={handleResendRegisterOtp}
                                disabled={loading || resendCountdown > 0}
                            >
                                {loading
                                    ? 'Đang gửi...'
                                    : resendCountdown > 0
                                        ? `Gửi lại sau ${resendCountdown}s`
                                        : 'Gửi lại OTP'}
                            </button>
                        </div>

                        <button
                            className="auth-skip"
                            type="button"
                            onClick={() => {
                                setStep('auth')
                                setOtp('')
                                setError('')
                                setSuccess('')
                                setResendCountdown(0)
                            }}
                        >
                            Quay lại
                        </button>
                    </>
                )}

                {/* NHẬP EMAIL QUÊN MẬT KHẨU */}
                {step === 'forgot' && (
                    <>
                        <h3>Quên mật khẩu?</h3>

                        <p className="auth-description">
                            Nhập email đã đăng ký. Chúng tôi sẽ gửi mã OTP
                            để bạn đặt lại mật khẩu.
                        </p>

                        <form onSubmit={handleForgotPassword}>
                            <div className="auth-field">
                                <label>Địa chỉ email</label>
                                <input
                                    type="email"
                                    placeholder="Nhập email đã đăng ký"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    maxLength={150}
                                    required
                                />
                            </div>

                            {error && (
                                <div className="auth-message error">
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="auth-message success">
                                    {success}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={loading}
                            >
                                {loading ? 'Đang gửi mã...' : 'Gửi mã OTP'}
                            </button>
                        </form>

                        <button
                            className="auth-skip"
                            type="button"
                            onClick={backToLogin}
                        >
                            Quay lại đăng nhập
                        </button>
                    </>
                )}

                {/* NHẬP OTP VÀ MẬT KHẨU MỚI */}
                {step === 'reset' && (
                    <>
                        <h3>Đặt lại mật khẩu</h3>

                        <p className="auth-description">
                            Nhập mã OTP được gửi đến:
                            <br />
                            <strong>{email}</strong>
                        </p>

                        <form onSubmit={handleResetPassword}>
                            <div className="auth-field">
                                <label>Mã OTP</label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="Nhập mã OTP 6 chữ số"
                                    value={otp}
                                    onChange={(e) =>
                                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                                    }
                                    maxLength={6}
                                    required
                                />
                            </div>

                            <div className="auth-field">
                                <label>Mật khẩu mới</label>
                                <input
                                    type="password"
                                    placeholder="Nhập mật khẩu mới"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                            </div>

                            <div className="auth-field">
                                <label>Xác nhận mật khẩu mới</label>
                                <input
                                    type="password"
                                    placeholder="Nhập lại mật khẩu mới"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                            </div>

                            {error && (
                                <div className="auth-message error">
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="auth-message success">
                                    {success}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={loading}
                            >
                                {loading ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                            </button>
                        </form>

                        {/* GỬI LẠI OTP ĐẶT LẠI MẬT KHẨU */}
                        <div className="auth-resend-wrapper">
                            <span>Chưa nhận được mã OTP?</span>

                            <button
                                type="button"
                                className="auth-resend-button"
                                onClick={handleResendOtp}
                                disabled={loading || resendCountdown > 0}
                            >
                                {loading
                                    ? 'Đang gửi...'
                                    : resendCountdown > 0
                                        ? `Gửi lại sau ${resendCountdown}s`
                                        : 'Gửi lại OTP'}
                            </button>
                        </div>

                        <button
                            className="auth-skip"
                            type="button"
                            onClick={backToLogin}
                        >
                            Quay lại đăng nhập
                        </button>
                    </>
                )}

                {/* ĐĂNG NHẬP VÀ ĐĂNG KÝ */}
                {step === 'auth' && (
                    <>
                        <h3>
                            {authMode === 'login'
                                ? 'Chào mừng bạn trở lại!'
                                : 'Tạo tài khoản FoodTrip'}
                        </h3>

                        <p className="auth-description">
                            {authMode === 'login'
                                ? 'Đăng nhập để khám phá thêm nhiều tính năng thú vị.'
                                : 'Tham gia cộng đồng khám phá ẩm thực Việt Nam.'}
                        </p>

                        <div className="auth-tabs">
                            <button
                                type="button"
                                className={authMode === 'login' ? 'active' : ''}
                                onClick={() => switchMode('login')}
                            >
                                Đăng nhập
                            </button>

                            <button
                                type="button"
                                className={authMode === 'register' ? 'active' : ''}
                                onClick={() => switchMode('register')}
                            >
                                Đăng ký
                            </button>
                        </div>

                        <div className="auth-google-section">
                            <div
                                ref={googleButtonRef}
                                className="auth-google-button"
                            ></div>

                            {googleLoading && (
                                <p className="auth-google-loading">
                                    Đang xác thực tài khoản Google...
                                </p>
                            )}
                        </div>

                        <div className="auth-divider">
                            <span>HOẶC</span>
                        </div>

                        <form onSubmit={handleSubmit}>
                            {authMode === 'register' && (
                                <>
                                    <div className="auth-field">
                                        <label>Họ và tên</label>
                                        <input
                                            type="text"
                                            placeholder="Nhập họ và tên"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            maxLength={150}
                                            required
                                        />
                                    </div>

                                    <div className="auth-field">
                                        <label>Số điện thoại</label>
                                        <input
                                            type="tel"
                                            placeholder="Nhập số điện thoại"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            maxLength={10}
                                            required
                                        />
                                    </div>
                                </>
                            )}

                            <div className="auth-field">
                                <label>Email</label>
                                <input
                                    type="email"
                                    placeholder="Nhập địa chỉ email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    maxLength={150}
                                    required
                                />
                            </div>

                            <div className="auth-field">
                                <label>Mật khẩu</label>
                                <input
                                    type="password"
                                    placeholder="Nhập mật khẩu"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                            </div>

                            {authMode === 'register' && (
                                <div className="auth-field">
                                    <label>Nhập lại mật khẩu</label>
                                    <input
                                        type="password"
                                        placeholder="Nhập lại mật khẩu"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        minLength={8}
                                        required
                                    />
                                </div>
                            )}

                            {authMode === 'login' && (
                                <div className="auth-forgot-wrapper">
                                    <button
                                        type="button"
                                        className="auth-forgot-link"
                                        onClick={() => {
                                            setError('')
                                            setSuccess('')
                                            setOtp('')
                                            setPassword('')
                                            setConfirmPassword('')
                                            setStep('forgot')
                                        }}
                                    >
                                        Quên mật khẩu?
                                    </button>
                                </div>
                            )}

                            {error && (
                                <div className="auth-message error">
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="auth-message success">
                                    {success}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={loading || googleLoading}
                            >
                                {loading
                                    ? 'Đang xử lý...'
                                    : authMode === 'login'
                                        ? 'Đăng nhập'
                                        : 'Tiếp tục đăng ký'}
                            </button>
                        </form>

                        <button
                            className="auth-skip"
                            type="button"
                            onClick={closeAuth}
                        >
                            Để sau, tôi muốn khám phá trước
                        </button>
                    </>
                )}
            </div>
        </div>
    )
}

export default AuthModal
