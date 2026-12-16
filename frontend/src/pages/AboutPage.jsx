
import { Link } from 'react-router-dom'
import './AboutPage.css'

const features = [
  {
    number: '01',
    icon: '⌕',
    title: 'Khám phá đặc sản',
    description:
      'Tìm hiểu những món ăn đặc trưng của từng vùng miền, từ nguyên liệu, hương vị đến câu chuyện phía sau mỗi món ăn.',
  },
  {
    number: '02',
    icon: '⌖',
    title: 'Tìm địa điểm thưởng thức',
    description:
      'Khám phá những nhà hàng và địa điểm có phục vụ món đặc sản, giúp hành trình trải nghiệm ẩm thực dễ dàng hơn.',
  },
  {
    number: '03',
    icon: '✧',
    title: 'Gợi ý thông minh',
    description:
      'Tiếp cận những gợi ý ẩm thực phù hợp với sở thích và nhu cầu khám phá của bạn.',
  },
]

function AboutPage() {
  return (
    <main className="about-page">
      {/* HERO */}
      <section className="about-hero">
        <div className="about-hero-overlay" />

        <div className="about-container about-hero-content">
          <span className="about-eyebrow">
            FOODTRIP · HÀNH TRÌNH ẨM THỰC VIỆT
          </span>

          <h1>
            Mỗi món ăn là
            <br />
            một câu chuyện <span>Việt Nam.</span>
          </h1>

          <p>
            FoodTrip đưa bạn đến gần hơn với bản sắc ẩm thực Việt,
            nơi mỗi vùng đất đều có một hương vị riêng đáng để khám phá.
          </p>

          <div className="about-hero-actions">
            <Link to="/dac-san/mien-bac" className="about-btn-primary">
              Bắt đầu khám phá <span>→</span>
            </Link>
            <a href="#about-story" className="about-btn-text">
              Tìm hiểu về chúng tôi ↓
            </a>
          </div>

          <div className="about-hero-note">
            <span className="about-note-line" />
            <span>Khám phá · Trải nghiệm · Lưu giữ</span>
          </div>
        </div>

        <div className="about-hero-label">
          <span>ẨM THỰC</span>
          <strong>VIỆT NAM</strong>
        </div>
      </section>

      {/* INTRO */}
      <section className="about-intro" id="about-story">
        <div className="about-container about-intro-grid">
          <div className="about-section-label">
            <span>01 / CÂU CHUYỆN</span>
            <div />
            <p>Về FoodTrip</p>
          </div>

          <div className="about-intro-content">
            <h2>
              Việt Nam không chỉ có những cảnh đẹp,
              <span> mà còn có những hương vị không thể quên.</span>
            </h2>

            <p>
              Mỗi vùng miền trên dải đất hình chữ S đều mang trong mình
              một nét văn hóa ẩm thực riêng. Có những món ăn đã trở thành
              niềm tự hào của địa phương, có những hương vị gắn liền với
              ký ức và cuộc sống của người Việt.
            </p>

            <p>
              FoodTrip được xây dựng với mong muốn trở thành cầu nối
              giúp mọi người dễ dàng khám phá những món đặc sản,
              tìm kiếm địa điểm thưởng thức và hiểu hơn về văn hóa
              ẩm thực trên khắp Việt Nam.
            </p>

            <div className="about-signature">
              <span className="about-signature-mark">F.</span>
              <div>
                <strong>FoodTrip</strong>
                <small>Đi để khám phá, ăn để cảm nhận.</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MISSION */}
      <section className="about-mission">
        <div className="about-container about-mission-inner">
          <span className="about-eyebrow">02 / ĐIỀU CHÚNG TÔI HƯỚNG ĐẾN</span>
          <h2>
            Lan tỏa hương vị Việt.
            <br />
            Kết nối những hành trình.
          </h2>
          <p>
            Không đơn thuần là nơi tìm kiếm món ăn, FoodTrip mong muốn
            góp phần đưa những giá trị ẩm thực địa phương đến gần hơn
            với cộng đồng.
          </p>

          <div className="about-mission-values">
            <div>
              <span>01</span>
              <strong>Khám phá</strong>
              <small>Mở rộng hiểu biết về ẩm thực từng vùng miền.</small>
            </div>
            <div>
              <span>02</span>
              <strong>Kết nối</strong>
              <small>Kết nối thực khách với những địa điểm thưởng thức.</small>
            </div>
            <div>
              <span>03</span>
              <strong>Gìn giữ</strong>
              <small>Tôn vinh nét đặc sắc trong văn hóa ẩm thực Việt.</small>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="about-features">
        <div className="about-container">
          <div className="about-features-heading">
            <div>
              <span className="about-small-label">03 / TRẢI NGHIỆM CÙNG FOODTRIP</span>
              <h2>Một hành trình, nhiều trải nghiệm.</h2>
            </div>
            <p>
              Từ việc tìm hiểu một món ăn đến khám phá nơi món ăn ấy
              được tạo nên, tất cả đều bắt đầu tại FoodTrip.
            </p>
          </div>

          <div className="about-feature-grid">
            {features.map((feature) => (
              <article className="about-feature-card" key={feature.number}>
                <div className="about-feature-top">
                  <span>{feature.number}</span>
                  <strong>{feature.icon}</strong>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className="about-feature-arrow">↗</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* REGIONS */}
      <section className="about-regions">
        <div className="about-container about-regions-inner">
          <div className="about-regions-heading">
            <span className="about-small-label">04 / DẢI ĐẤT HÌNH CHỮ S</span>
            <h2>Ba miền, ngàn hương vị.</h2>
            <p>
              Mỗi miền đất là một sắc thái riêng, cùng tạo nên bức tranh
              ẩm thực phong phú của Việt Nam.
            </p>
          </div>

          <div className="about-region-list">
            <Link to="/dac-san/mien-bac" className="about-region-item">
              <span>01</span>
              <strong>Miền Bắc</strong>
              <small>Tinh tế và hài hòa</small>
              <b>↗</b>
            </Link>

            <Link to="/dac-san/mien-trung" className="about-region-item">
              <span>02</span>
              <strong>Miền Trung</strong>
              <small>Đậm đà và đặc sắc</small>
              <b>↗</b>
            </Link>

            <Link to="/dac-san/mien-nam" className="about-region-item">
              <span>03</span>
              <strong>Miền Nam</strong>
              <small>Phóng khoáng và đa dạng</small>
              <b>↗</b>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="about-cta">
        <div className="about-container about-cta-inner">
          <span className="about-eyebrow">HÀNH TRÌNH CỦA BẠN BẮT ĐẦU TỪ ĐÂY</span>
          <h2>
            Bạn đã sẵn sàng
            <br />
            khám phá <span>hương vị Việt?</span>
          </h2>
          <p>
            Cùng FoodTrip tìm kiếm món ngon tiếp theo trong hành trình
            khám phá Việt Nam của bạn.
          </p>
          <Link to="/" className="about-btn-primary">
            Khám phá FoodTrip <span>→</span>
          </Link>
        </div>
      </section>
    </main>
  )
}

export default AboutPage
