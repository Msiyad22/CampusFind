import { useState, useEffect } from "react";

function App() {
  const [message, setMessage] = useState("Connecting...");

  useEffect(() => {
    fetch("http://localhost:5000")
      .then((response) => {
        if (!response.ok) throw new Error("Request failed");
        return response.text();
      })
      .then((data) => setMessage(data))
      .catch(() => setMessage("Backend connection failed"));
  }, []);

  return (
    <div style={{ textAlign: "center", padding: "50px" }}>
      <h1>CampusFind</h1>
      <h2>Welcome to CampusFind</h2>
      <p>{message}</p>
    </div>
  );
}

export default App;