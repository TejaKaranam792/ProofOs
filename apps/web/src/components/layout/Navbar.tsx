"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useSignMessage } from "wagmi";
import { SiweMessage } from "siwe";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, LayoutDashboard, Search, Briefcase,
  Menu, X, Zap, ChevronDown
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import api from "@/lib/api";
import toast from "react-hot-toast";
import Image from "next/image";

const navLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/explore", label: "Explore", icon: Search },
  { href: "/submit", label: "Submit Proof", icon: Zap },
  { href: "/employer", label: "Employers", icon: Briefcase },
];

export function Navbar() {
  const pathname = usePathname();
  const { address, isConnected, chain } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { user, setAuth, logout, refreshUser, token } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  // Initialize session on mount/refresh
  useEffect(() => {
    if (token && !user) {
      refreshUser();
    }
  }, [token, user, refreshUser]);

  // Sign-In With Ethereum
  const signIn = async () => {
    if (!address || !isConnected) return;
    setSigningIn(true);
    try {
      // 1. Get nonce
      const nonceRes = await api.get(`/api/auth/nonce/${address}`);
      const nonce = nonceRes.data.data.nonce;

      // 2. Build SIWE message
      const siweMessage = new SiweMessage({
        domain: window.location.host,
        address,
        statement: "Sign in to ProofOS to prove your work on-chain.",
        uri: window.location.origin,
        version: "1",
        chainId: chain?.id || 11155111,
        nonce,
      });

      const message = siweMessage.prepareMessage();
      const signature = await signMessageAsync({ message, account: address as `0x${string}` });

      // 3. Verify
      const verifyRes = await api.post("/api/auth/verify", { message, signature });
      const { token, user } = verifyRes.data.data;

      setAuth(user, token);
      toast.success(`Welcome back, ${user.displayName || user.walletAddress.slice(0, 6)}!`);
    } catch (err: any) {
      console.error("SIWE error:", err);
      toast.error(err?.response?.data?.error || "Sign in failed");
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <nav
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        background: "rgba(10,10,15,0.85)",
        backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "0 24px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "64px" }}>

          {/* Logo */}
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none" }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: "linear-gradient(135deg, #7c3aed, #3b82f6)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <Shield size={20} color="white" />
            </div>
            <span style={{ fontFamily: "Space Grotesk, sans-serif", fontWeight: 700, fontSize: "1.25rem", color: "#f0f0ff" }}>
              Proof<span style={{ color: "#7c3aed" }}>OS</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div style={{ display: "flex", gap: "4px", alignItems: "center" }} className="hidden-mobile">
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  style={{
                    display: "flex", alignItems: "center", gap: "6px",
                    padding: "8px 14px", borderRadius: "8px",
                    fontSize: "0.875rem", fontWeight: 500,
                    textDecoration: "none",
                    color: active ? "#a78bfa" : "#a0a0c0",
                    background: active ? "rgba(124,58,237,0.12)" : "transparent",
                    border: active ? "1px solid rgba(124,58,237,0.2)" : "1px solid transparent",
                    transition: "all 0.2s",
                  }}
                >
                  <Icon size={15} />
                  {label}
                </Link>
              );
            })}
          </div>

          {/* Auth Area */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <ConnectButton.Custom>
              {({ account, chain, openAccountModal, openConnectModal, mounted }) => {
                if (!mounted) return null;
                if (!account) {
                  return (
                    <button
                      className="btn-primary btn-sm"
                      onClick={openConnectModal}
                      id="connect-wallet-btn"
                    >
                      Connect Wallet
                    </button>
                  );
                }

                return (
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    {isConnected && !token && (
                      <button
                        className="btn-primary btn-sm"
                        onClick={signIn}
                        disabled={signingIn}
                        id="sign-in-btn"
                        style={{ opacity: signingIn ? 0.7 : 1 }}
                      >
                        {signingIn ? "Signing..." : "Sign In"}
                      </button>
                    )}
                    {user && (
                      <Link href={`/profile/${user.walletAddress}`} style={{ textDecoration: "none" }}>
                        <div style={{
                          display: "flex", alignItems: "center", gap: "8px",
                          padding: "6px 12px", borderRadius: "10px",
                          background: "rgba(124,58,237,0.1)",
                          border: "1px solid rgba(124,58,237,0.2)",
                          cursor: "pointer",
                        }}>
                          {user.avatarUrl
                            ? <Image src={user.avatarUrl} alt="avatar" width={24} height={24} style={{ borderRadius: "50%" }} />
                            : <div style={{ width: 24, height: 24, borderRadius: "50%", background: "linear-gradient(135deg, #7c3aed, #3b82f6)" }} />
                          }
                          <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#a78bfa" }}>
                            {user.displayName || `${user.walletAddress.slice(0, 6)}...`}
                          </span>
                          <span style={{
                            fontSize: "0.7rem", background: "rgba(124,58,237,0.3)",
                            color: "#a78bfa", padding: "2px 7px", borderRadius: 100,
                          }}>
                            {user.reputationScore} REP
                          </span>
                        </div>
                      </Link>
                    )}
                    <button
                      onClick={openAccountModal}
                      style={{
                        display: "flex", alignItems: "center", gap: "6px",
                        padding: "6px 12px", borderRadius: "10px",
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        color: "#a0a0c0", fontSize: "0.8rem", fontWeight: 600,
                        cursor: "pointer",
                      }}
                      id="wallet-account-btn"
                    >
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
                      {account.displayName}
                    </button>
                  </div>
                );
              }}
            </ConnectButton.Custom>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              style={{ background: "transparent", border: "none", color: "#a0a0c0", cursor: "pointer", display: "none" }}
              id="mobile-menu-btn"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              background: "rgba(10,10,15,0.95)",
              borderTop: "1px solid rgba(255,255,255,0.06)",
              padding: "16px 24px",
            }}
          >
            {navLinks.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                style={{
                  display: "flex", alignItems: "center", gap: "10px",
                  padding: "12px", borderRadius: "10px", marginBottom: "4px",
                  color: pathname === href ? "#a78bfa" : "#a0a0c0",
                  textDecoration: "none", fontSize: "0.95rem", fontWeight: 500,
                }}
              >
                <Icon size={18} />
                {label}
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
