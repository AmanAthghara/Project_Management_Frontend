import { Link } from "react-router-dom";

const NotFoundPage = () => {
  return (
    <div style={{ padding: 24 }}>
      <h1>404</h1>
      <p>Page not found.</p>
      <Link to="/dashboard">Go back to dashboard</Link>
    </div>
  );
};

export default NotFoundPage;