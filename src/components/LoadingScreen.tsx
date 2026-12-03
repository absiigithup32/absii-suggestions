export default function LoadingScreen({ message = "جاري تجهيز الموقع..." }: { message?: string }) {
  return (
    <div className="absii-loading">
      <div className="loading-content">
        <div className="loading-logo">
          <span className="loading-ring" />
          <img
            src="https://files.kick.com/images/user/27894320/profile_image/conversion/9220a82c-b079-4970-ab0e-9818108e2a5f-fullsize.webp"
            alt="عبسي"
          />
        </div>
        <h2>ABSII<span>.</span></h2>
        <p>{message}</p>
        <div className="loading-track">
          <span />
        </div>
        <small>COMMUNITY EXPERIENCE</small>
      </div>
    </div>
  );
}
