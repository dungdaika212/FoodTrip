
import { Link, useLocation } from 'react-router-dom'

function MegaMenu({ isOpen }) {
    const location = useLocation()
    const pathname = location.pathname

    const isRegionPage = pathname.startsWith('/dac-san')
    const isAIPage = pathname === '/ai-goi-y'
    const isTopPage = pathname === '/top-de-cu'
    const isMapPage = pathname === '/ban-do-mon-ngon'
    const isCommunityPage = pathname === '/cong-dong-de-cu'

    return (
        <div className={`mega-menu-overlay ${isOpen ? 'open' : ''}`}>
            <div className="mega-menu-content">

                <div className="mega-sidebar">
                    <ul>
                        <li className={isRegionPage ? 'active' : ''}>
                            <Link to="/dac-san/mien-bac">
                                Đặc sản vùng miền <span>›</span>
                            </Link>
                        </li>

                        <li className={isAIPage ? 'active' : ''}>
                            <Link to="/ai-goi-y">
                                AI gợi ý ẩm thực <span>›</span>
                            </Link>
                        </li>

                        <li className={isTopPage ? 'active' : ''}>
                            <Link to="/top-de-cu">
                                Top đề cử <span>›</span>
                            </Link>
                        </li>

                        <li className={isMapPage ? 'active' : ''}>
                            <Link to="/ban-do-mon-ngon">
                                Bản đồ món ngon <span>›</span>
                            </Link>
                        </li>

                        <li className={isCommunityPage ? 'active' : ''}>
                            <Link to="/cong-dong-de-cu">
                                Cộng đồng đề cử <span>›</span>
                            </Link>
                        </li>

                        <li className={pathname === '/ve-chung-toi' ? 'active' : ''}>
                            <Link to="/ve-chung-toi">
                                Về FoodTrip <span>›</span>
                            </Link>
                        </li>
                    </ul>
                </div>

                <div className="mega-main-links">

                    <div className="menu-column">
                        <h4>Miền Bắc</h4>
                        <p>Khám phá đặc sản và văn hóa ẩm thực miền Bắc.</p>
                        <Link to="/dac-san/mien-bac" className="view-all">
                            Khám phá miền Bắc ›
                        </Link>
                    </div>

                    <div className="menu-column">
                        <h4>Miền Trung</h4>
                        <p>Khám phá những món ngon mang đậm bản sắc miền Trung.</p>
                        <Link to="/dac-san/mien-trung" className="view-all">
                            Khám phá miền Trung ›
                        </Link>
                    </div>

                    <div className="menu-column">
                        <h4>Miền Nam</h4>
                        <p>Khám phá sự phong phú của ẩm thực phương Nam.</p>
                        <Link to="/dac-san/mien-nam" className="view-all">
                            Khám phá miền Nam ›
                        </Link>
                    </div>

                </div>
            </div>
        </div>
    )
}

export default MegaMenu
