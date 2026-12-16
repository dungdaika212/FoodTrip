
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API_BASE_URL from '../config/api';

const API = `${API_BASE_URL}/foods.php`;

function Hero() {
  const navigate = useNavigate();

  const [foods, setFoods] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFoods = async () => {
      try {
        const response = await fetch(API);
        const result = await response.json();

        const foodList = Array.isArray(result)
          ? result
          : Array.isArray(result.data)
            ? result.data
            : Array.isArray(result.data?.foods)
              ? result.data.foods
              : Array.isArray(result.foods)
                ? result.foods
                : [];

        setFoods(foodList);
      } catch (error) {
        console.error('Không thể tải danh sách món ăn:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchFoods();
  }, []);

  const filteredFoods = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    if (!search) return [];

    return foods
      .filter((food) =>
        food.name?.toLowerCase().includes(search)
      )
      .slice(0, 6);
  }, [foods, keyword]);

  const popularSuggestions = ['Phở', 'Mì Quảng', 'Bánh xèo'];

  const handleSelectFood = (food) => {
    if (!food?.slug) return;

    setKeyword(food.name);
    setIsFocused(false);
    navigate(`/mon-an/${food.slug}`);
  };

  const handleSearch = (event) => {
    event.preventDefault();

    if (filteredFoods.length > 0) {
      handleSelectFood(filteredFoods[0]);
    }
  };

  const handleSuggestion = (item) => {
    setKeyword(item);
    setIsFocused(true);
  };

  return (
    <section className="hero-section">

      {/* VIDEO BACKGROUND */}
      <div className="hero-video-wrapper">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="hero-video-bg"
        >
          <source
            src="/assets/videos/videotrangchu.mp4"
            type="video/mp4"
          />
        </video>
      </div>

      <div className="hero-overlay"></div>

      {/* TIÊU ĐỀ BANNER */}
      <div className="hero-content">
        <span className="hero-main-label">
          HÀNH TRÌNH KHÁM PHÁ ẨM THỰC VIỆT
        </span>

        <h1>
          Khám phá vùng miền
          <br />
          <span>Đề cử món ngon</span>
        </h1>

        <p>
          Tìm kiếm những hương vị đặc sắc và khám phá
          văn hóa ẩm thực trên khắp Việt Nam.
        </p>
      </div>

      {/* KHUNG TÌM KIẾM MỚI */}
      <div className="search-panel-box">

        <div className="hero-discovery-card">

          {/* HÌNH ẢNH BÊN TRÁI */}
          <div className="hero-food-visual">
          <img
              src="/assets/images/pho.png"
              alt="Khám phá món ăn đặc sản Việt Nam"
          />

            <div className="hero-food-visual-overlay">
              <span>FOODTRIP DISCOVERY</span>

              <h3>
                Hương vị Việt Nam
                <br />
                trong từng hành trình
              </h3>

              <p>
                Khám phá món ngon từ mọi miền đất nước.
              </p>
            </div>

            <div className="hero-food-badge">
              <span>✦</span> TASTE OF VIETNAM
            </div>
          </div>

          {/* NỘI DUNG TÌM KIẾM BÊN PHẢI */}
          <div className="hero-discovery-content">

            <div className="hero-search-heading">
              <span className="hero-search-label">
                KHÁM PHÁ ẨM THỰC
              </span>

              <h2>
                Hôm nay bạn muốn
                <span> ăn gì?</span>
              </h2>

              <p>
                Nhập tên món ăn bạn yêu thích để bắt đầu
                hành trình khám phá.
              </p>
            </div>

            <form
              className="hero-search-form"
              onSubmit={handleSearch}
            >
              <div className="hero-search-input-wrap">
                <span className="hero-search-icon">⌕</span>

                <input
                  type="text"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  onFocus={() => setIsFocused(true)}
                  placeholder="Ví dụ: Phở, Bánh xèo, Mì Quảng..."
                  aria-label="Tìm kiếm món ăn"
                />

                {keyword && (
                  <button
                    type="button"
                    className="hero-search-clear"
                    onClick={() => setKeyword('')}
                    aria-label="Xóa nội dung tìm kiếm"
                  >
                    ×
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="btn-submit-search"
              >
                Tìm món ngon
                <span>→</span>
              </button>

              {isFocused && (
                <div className="hero-search-dropdown">
                  {keyword.trim() ? (
                    <>
                      <div className="hero-dropdown-title">
                        KẾT QUẢ TÌM KIẾM
                      </div>

                      {loading ? (
                        <div className="hero-search-message">
                          Đang tìm món ăn...
                        </div>
                      ) : filteredFoods.length > 0 ? (
                        filteredFoods.map((food) => (
                          <button
                            type="button"
                            className="hero-search-result"
                            key={food.id || food.slug}
                            onClick={() => handleSelectFood(food)}
                          >
                            <span className="hero-result-icon">
                              ●
                            </span>

                            <span className="hero-result-info">
                              <strong>{food.name}</strong>

                              <small>
                                {food.province_name || 'Đặc sản Việt Nam'}
                              </small>
                            </span>

                            <span className="hero-result-arrow">
                              →
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="hero-search-message">
                          Không tìm thấy món ăn phù hợp.
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="hero-dropdown-title">
                        GỢI Ý TÌM KIẾM
                      </div>

                      <div className="hero-suggestion-list">
                        {popularSuggestions.map((item) => (
                          <button
                            type="button"
                            key={item}
                            onClick={() => handleSuggestion(item)}
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </form>

            {/* GỢI Ý NHANH */}
            <div className="hero-search-hint">
              <span>Đang được yêu thích:</span>

              <div className="hero-search-hint-list">
                {popularSuggestions.map((item) => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => handleSuggestion(item)}
                  >
                    {item}
                    <span>↗</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="hero-discovery-footer">
              <span>✦</span>
              Khám phá đặc sản ba miền cùng FoodTrip
            </div>

          </div>
        </div>
      </div>

    </section>
  );
}

export default Hero;
