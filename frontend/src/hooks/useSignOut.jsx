import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import useAuth from "./useAuth";

const useSignOut = () => {
  const { signOutLocally } = useAuth();
  const navigate = useNavigate();

  return async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      signOutLocally();
      navigate("/");
    }
  };
};

export default useSignOut;
