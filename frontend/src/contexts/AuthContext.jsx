import API from '../config/api'
import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback
} from 'react'

const AuthContext = createContext(null)


export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [authLoading, setAuthLoading] = useState(true)

    const [showAuth, setShowAuth] = useState(false)
    const [authMode, setAuthMode] = useState('login')
    const [pendingAction, setPendingAction] = useState(null)

    // Kiểm tra phiên đăng nhập khi mở website
    const checkSession = useCallback(async () => {
        try {
            const response = await fetch(`${API}/check-session.php`, {
                method: 'GET',
                credentials: 'include'
            })

            const result = await response.json()

            if (result.success && result.logged_in) {
                setUser(result.data)
            } else {
                setUser(null)
            }
        } catch (error) {
            console.error('Lỗi kiểm tra phiên đăng nhập:', error)
            setUser(null)
        } finally {
            setAuthLoading(false)
        }
    }, [])

    useEffect(() => {
        checkSession()
    }, [checkSession])

    // Mở popup đăng nhập
    const openLogin = useCallback((action = null) => {
        setAuthMode('login')
        setPendingAction(() => action)
        setShowAuth(true)
    }, [])

    // Mở popup đăng ký
    const openRegister = useCallback(() => {
        setAuthMode('register')
        setPendingAction(null)
        setShowAuth(true)
    }, [])

    // Đóng popup
    const closeAuth = useCallback(() => {
        setShowAuth(false)
        setPendingAction(null)
    }, [])

    // Cập nhật người dùng sau khi đăng nhập thành công
    const login = useCallback((userData) => {
        setUser(userData)
        setShowAuth(false)

        if (pendingAction) {
            pendingAction()
        }

        setPendingAction(null)
    }, [pendingAction])

    // Đăng xuất
    const logout = useCallback(async () => {
        try {
            await fetch(`${API}/logout.php`, {
                method: 'POST',
                credentials: 'include'
            })
        } catch (error) {
            console.error('Lỗi đăng xuất:', error)
        } finally {
            setUser(null)
            setShowAuth(false)
            setPendingAction(null)
        }
    }, [])

    return (
        <AuthContext.Provider value={{
            user,
            authLoading,
            showAuth,
            authMode,
            setAuthMode,
            openLogin,
            openRegister,
            closeAuth,
            login,
            logout,
            checkSession
        }}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    return useContext(AuthContext)
}
