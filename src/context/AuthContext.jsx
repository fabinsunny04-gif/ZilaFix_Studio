import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, signInWithGoogle, signUpWithEmail, loginWithEmail, logout, deleteUserAccount } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      setCurrentUser(null);
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setUserData(data);
            setUserRole(data.role);
          } else {
            setUserData(null);
            setUserRole("user");
          }
        } catch(e) {
          setUserData(null);
          setUserRole("user");
        }
      } else {
        setCurrentUser(null);
        setUserData(null);
        setUserRole(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const login = async () => {
    const { user, role } = await signInWithGoogle();
    setCurrentUser(user);
    setUserRole(role);
  };

  const signupEmail = async (email, password, name) => {
    const { user, role } = await signUpWithEmail(email, password, name);
    setCurrentUser(user);
    setUserRole(role);
  };

  const loginEmail = async (email, password) => {
    const { user, role } = await loginWithEmail(email, password);
    setCurrentUser(user);
    setUserRole(role);
  };

  const logoutUser = async () => {
    await logout();
    setCurrentUser(null);
    setUserData(null);
    setUserRole(null);
  };

  const deleteAccount = async () => {
    try {
      await deleteUserAccount();
      // Auth state listener handles cleanup automatically
    } catch (error) {
      console.error("Failed to delete account:", error);
      throw error;
    }
  };

  const value = {
    currentUser,
    userData,
    userRole,
    login,
    signupEmail,
    loginEmail,
    logout: logoutUser,
    deleteAccount
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
