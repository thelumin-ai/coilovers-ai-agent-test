"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Phone, 
  PhoneOff, 
  Mic, 
  Volume2, 
  Info, 
  CheckCircle, 
  MessageSquare, 
  AlertTriangle,
  Loader2,
  Wrench,
  HelpCircle,
  ShieldCheck
} from "lucide-react";

interface TranscriptMessage {
  role: "user" | "agent" | "system";
  content: string;
}

type CallState = "idle" | "connecting" | "live" | "agent-speaking" | "customer-speaking" | "ended" | "error";

export default function Home() {
  const [callState, setCallState] = useState<CallState>("idle");
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [callId, setCallId] = useState<string | null>(null);
  
  const sdkRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll the transcript area as new messages arrive
  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [transcript]);

  // Load Retell SDK dynamically on client side to avoid SSR ReferenceErrors
  useEffect(() => {
    let activeClient: any = null;

    const initRetell = async () => {
      try {
        const { RetellWebClient } = await import("retell-client-js-sdk");
        const client = new RetellWebClient();
        sdkRef.current = client;
        activeClient = client;

        // Set up event listeners
        client.on("call_started", () => {
          console.log("Retell Call Started");
          setCallState("live");
          setErrorMsg(null);
        });

        client.on("call_ready", () => {
          console.log("Retell Call Ready");
          setCallState("live");
        });

        client.on("call_ended", () => {
          console.log("Retell Call Ended");
          setCallState("ended");
        });

        client.on("agent_start_talking", () => {
          console.log("Agent started talking");
          setCallState("agent-speaking");
        });

        client.on("agent_stop_talking", () => {
          console.log("Agent stopped talking");
          // Revert to live (active connection) when agent stops speaking
          setCallState("live");
        });

        client.on("update", (update: any) => {
          console.log("Retell SDK Update:", update);
          if (update && (update.transcript || update.transcript_with_tool_calls)) {
            const rawTranscript = update.transcript || update.transcript_with_tool_calls;
            if (Array.isArray(rawTranscript)) {
              setTranscript(rawTranscript);

              // Check if the last speaker is the user to dynamically adjust state
              if (rawTranscript.length > 0) {
                const lastMessage = rawTranscript[rawTranscript.length - 1];
                if (lastMessage.role === "user" && !client.isAgentTalking) {
                  setCallState("customer-speaking");
                }
              }
            }
          }
        });

        client.on("metadata", (metadata: any) => {
          console.log("Retell Call Metadata:", metadata);
        });

        client.on("error", (err: any) => {
          console.error("Retell Client Error:", err);
          setErrorMsg(typeof err === "string" ? err : "A connection error occurred during the voice test.");
          setCallState("error");
          client.stopCall();
        });
      } catch (err: any) {
        console.error("Failed to load Retell Client SDK:", err);
        setErrorMsg("Failed to initialize the voice test client in your browser.");
        setCallState("error");
      }
    };

    initRetell();

    return () => {
      if (activeClient) {
        activeClient.stopCall();
      }
    };
  }, []);

  const handleStartCall = async () => {
    if (!sdkRef.current) {
      setErrorMsg("The voice assistant client is still initializing. Please wait a moment.");
      return;
    }

    setErrorMsg(null);
    setTranscript([]);
    setCallState("connecting");

    // 1. Request Microphone Permission explicitly
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Clean up the test track immediately so it doesn't conflict
      stream.getTracks().forEach((track) => track.stop());
    } catch (err: any) {
      console.error("Microphone permission denied:", err);
      setErrorMsg("Microphone permission was denied. Please allow microphone access in your browser settings to test the voice agent.");
      setCallState("error");
      return;
    }

    // 2. Fetch the WebRTC Access Token from our server API
    try {
      const res = await fetch("/api/create-web-call", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to create call session.");
      }

      const { access_token, call_id } = await res.json();
      setCallId(call_id);

      // Start the voice call via the Web client
      await sdkRef.current.startCall({
        accessToken: access_token,
      });

      // Prompt browser audio playback context if needed (some browsers require it)
      await sdkRef.current.startAudioPlayback();

    } catch (err: any) {
      console.error("Error establishing voice call:", err);
      setErrorMsg(err.message || "Failed to connect to the voice agent server.");
      setCallState("error");
    }
  };

  const handleEndCall = () => {
    if (sdkRef.current) {
      try {
        sdkRef.current.stopCall();
      } catch (err) {
        console.error("Error stopping call:", err);
      }
    }
    setCallState("ended");
  };

  // Helper to render state badges
  const renderStatusBadge = () => {
    let colorClass = "bg-gray-500";
    let text = "Idle";
    let pulseClass = "";

    switch (callState) {
      case "idle":
        colorClass = "bg-gray-500";
        text = "Idle Ready";
        break;
      case "connecting":
        colorClass = "bg-amber-500";
        text = "Connecting WebRTC";
        break;
      case "live":
        colorClass = "bg-emerald-500";
        text = "Call Live (Listening)";
        pulseClass = "pulse-active-green";
        break;
      case "agent-speaking":
        colorClass = "bg-blue-500";
        text = "Agent Speaking";
        pulseClass = "pulse-active-blue";
        break;
      case "customer-speaking":
        colorClass = "bg-red-500";
        text = "Customer Speaking";
        pulseClass = "pulse-active-red";
        break;
      case "ended":
        colorClass = "bg-gray-400";
        text = "Call Ended";
        break;
      case "error":
        colorClass = "bg-rose-600";
        text = "System Error";
        break;
    }

    return (
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <span 
          className={pulseClass}
          style={{ 
            display: "inline-block", 
            width: "10px", 
            height: "10px", 
            borderRadius: "50%", 
            backgroundColor: `var(--state-${callState})` 
          }} 
        />
        <span style={{ fontWeight: 600, fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          {text}
        </span>
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      {/* HEADER SECTION */}
      <header style={{ 
        borderBottom: "1px solid var(--carbon-border)", 
        backgroundColor: "var(--bg-card)",
        padding: "1rem 0"
      }}>
        <div className="container" style={{ display: "flex", justifyContent: "between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ 
              fontWeight: 900, 
              fontSize: "1.5rem", 
              letterSpacing: "-0.03em", 
              color: "var(--carbon-dark)" 
            }}>
              COILOVERS<span style={{ color: "var(--accent-red)" }}>.COM</span>
            </span>
            <span style={{ 
              borderLeft: "1px solid var(--carbon-border)", 
              paddingLeft: "10px", 
              fontSize: "0.75rem", 
              fontWeight: 600, 
              color: "var(--text-secondary)",
              textTransform: "uppercase",
              letterSpacing: "0.1em"
            }}>
              AI Labs
            </span>
          </div>
          <nav style={{ display: "flex", gap: "1.5rem", fontSize: "0.875rem", fontWeight: 500, color: "var(--text-secondary)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <ShieldCheck size={14} style={{ color: "var(--accent-red)" }} /> WebRTC Secure
            </span>
          </nav>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main style={{ flex: 1, padding: "3rem 0" }}>
        <div className="container">
          
          {/* HERO SECTION */}
          <section style={{ textAlign: "center", marginBottom: "3rem" }}>
            <h1 className="heading-hero" style={{ marginBottom: "1rem" }}>
              Test the Coilovers.com AI Suspension Assistant
            </h1>
            <p className="subheadline">
              Speak with our AI assistant to ask about coilovers, suspension fitment, brands, ride goals, and general product guidance.
            </p>
          </section>

          {/* TESTING INTERFACE GRID */}
          <div style={{ 
            display: "grid", 
            gridTemplateColumns: "1fr", 
            gap: "2rem",
            maxWidth: "1000px",
            margin: "0 auto"
          }}>
            {/* CONSOLE PANEL */}
            <div style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--carbon-border)",
              borderRadius: "var(--border-radius-lg)",
              boxShadow: "var(--shadow-md)",
              overflow: "hidden"
            }}>
              {/* PANEL HEADER */}
              <div style={{
                padding: "1.25rem 1.5rem",
                borderBottom: "1px solid var(--carbon-border)",
                backgroundColor: "#fafafa",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Wrench size={18} style={{ color: "var(--carbon-dark)" }} />
                  <span style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "0.875rem", letterSpacing: "0.05em" }}>
                    Voice Test Console
                  </span>
                </div>
                {renderStatusBadge()}
              </div>

              {/* PANEL BODY */}
              <div style={{ padding: "2rem" }}>
                
                {/* INSTRUCTION CARD */}
                <div style={{
                  backgroundColor: "var(--bg-primary)",
                  borderLeft: "4px solid var(--carbon-dark)",
                  padding: "1.25rem",
                  borderRadius: "0 var(--border-radius-md) var(--border-radius-md) 0",
                  marginBottom: "2rem",
                  display: "flex",
                  gap: "12px",
                  alignItems: "start"
                }}>
                  <Info size={20} style={{ color: "var(--carbon-dark)", flexShrink: 0, marginTop: "2px" }} />
                  <div>
                    <h4 style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "4px", color: "var(--carbon-dark)" }}>
                      Quick Instructions
                    </h4>
                    <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", lineHeight: "1.45" }}>
                      Click <strong>Start Voice Test</strong>, allow microphone access, and ask the assistant about your vehicle, preferred ride height, driving style, or coilover brand options.
                    </p>
                  </div>
                </div>

                {/* CALL STATE VISUALIZER / ACTION AREA */}
                <div style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "2rem 1rem",
                  border: "1px dashed var(--carbon-border)",
                  borderRadius: "var(--border-radius-md)",
                  backgroundColor: "#fafafa",
                  marginBottom: "2rem"
                }}>
                  
                  {/* SOUND WAVES VISUAL */}
                  <div className={`sound-waves ${(callState === "agent-speaking" || callState === "customer-speaking" || callState === "live") ? "active" : ""}`} style={{ marginBottom: "1.5rem" }}>
                    <div className="sound-wave-bar" style={{ backgroundColor: callState === "agent-speaking" ? "var(--state-speaking)" : callState === "customer-speaking" ? "var(--state-customer-speaking)" : "var(--carbon-dark)" }}></div>
                    <div className="sound-wave-bar" style={{ backgroundColor: callState === "agent-speaking" ? "var(--state-speaking)" : callState === "customer-speaking" ? "var(--state-customer-speaking)" : "var(--carbon-dark)" }}></div>
                    <div className="sound-wave-bar" style={{ backgroundColor: callState === "agent-speaking" ? "var(--state-speaking)" : callState === "customer-speaking" ? "var(--state-customer-speaking)" : "var(--carbon-dark)" }}></div>
                    <div className="sound-wave-bar" style={{ backgroundColor: callState === "agent-speaking" ? "var(--state-speaking)" : callState === "customer-speaking" ? "var(--state-customer-speaking)" : "var(--carbon-dark)" }}></div>
                    <div className="sound-wave-bar" style={{ backgroundColor: callState === "agent-speaking" ? "var(--state-speaking)" : callState === "customer-speaking" ? "var(--state-customer-speaking)" : "var(--carbon-dark)" }}></div>
                  </div>

                  {/* ACTIVE CALL STATE DESCRIPTION */}
                  <div style={{ textAlign: "center", marginBottom: "2rem" }}>
                    {callState === "idle" && (
                      <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                        Ready to connect. Make sure your microphone is plugged in.
                      </p>
                    )}
                    {callState === "connecting" && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "center" }}>
                        <Loader2 size={16} className="animate-spin" style={{ color: "var(--accent-red)" }} />
                        <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                          Acquiring WebRTC stream and creating session...
                        </p>
                      </div>
                    )}
                    {(callState === "live" || callState === "agent-speaking" || callState === "customer-speaking") && (
                      <div>
                        <p style={{ fontSize: "1rem", fontWeight: 700, color: "var(--carbon-dark)", marginBottom: "4px" }}>
                          {callState === "agent-speaking" ? "Agent is speaking..." : callState === "customer-speaking" ? "You are speaking..." : "Listening for your voice..."}
                        </p>
                        <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                          Call ID: {callId || "Unknown"}
                        </p>
                      </div>
                    )}
                    {callState === "ended" && (
                      <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                        Voice test ended. You can start a new session anytime.
                      </p>
                    )}
                    {callState === "error" && errorMsg && (
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", color: "var(--state-error)" }}>
                        <AlertTriangle size={16} />
                        <p style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                          {errorMsg}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* CONTROL BUTTONS */}
                  <div style={{ display: "flex", gap: "1rem" }}>
                    {callState === "idle" || callState === "ended" || callState === "error" ? (
                      <button 
                        onClick={handleStartCall}
                        style={{
                          backgroundColor: "var(--accent-red)",
                          color: "var(--text-light)",
                          fontWeight: 700,
                          fontSize: "1rem",
                          padding: "0.875rem 2rem",
                          borderRadius: "var(--border-radius-sm)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          boxShadow: "var(--shadow-md)",
                          textTransform: "uppercase",
                          letterSpacing: "0.03em"
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--accent-red-hover)"}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--accent-red)"}
                      >
                        <Phone size={18} />
                        Start Voice Test
                      </button>
                    ) : (
                      <button 
                        onClick={handleEndCall}
                        style={{
                          backgroundColor: "var(--carbon-dark)",
                          color: "var(--text-light)",
                          fontWeight: 700,
                          fontSize: "1rem",
                          padding: "0.875rem 2rem",
                          borderRadius: "var(--border-radius-sm)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          boxShadow: "var(--shadow-md)",
                          textTransform: "uppercase",
                          letterSpacing: "0.03em"
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "#333333"}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--carbon-dark)"}
                      >
                        <PhoneOff size={18} />
                        End Call
                      </button>
                    )}
                  </div>

                </div>

                {/* TRANSCRIPT AREA */}
                <div style={{ 
                  border: "1px solid var(--carbon-border)", 
                  borderRadius: "var(--border-radius-md)",
                  backgroundColor: "#ffffff",
                  overflow: "hidden"
                }}>
                  <div style={{
                    padding: "0.75rem 1rem",
                    borderBottom: "1px solid var(--carbon-border)",
                    backgroundColor: "#fafafa",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}>
                    <MessageSquare size={16} style={{ color: "var(--text-secondary)" }} />
                    <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Live Transcription
                    </span>
                  </div>

                  <div 
                    className="custom-scrollbar"
                    style={{
                      height: "250px",
                      overflowY: "auto",
                      padding: "1rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.875rem",
                      backgroundColor: "#fcfcfc"
                    }}
                  >
                    {transcript.length === 0 ? (
                      <div style={{ 
                        height: "100%", 
                        display: "flex", 
                        flexDirection: "column", 
                        alignItems: "center", 
                        justifyContent: "center",
                        color: "var(--text-muted)",
                        textAlign: "center"
                      }}>
                        <MessageSquare size={24} style={{ marginBottom: "8px", opacity: 0.5 }} />
                        <p style={{ fontSize: "0.875rem" }}>
                          No conversation history yet. Start the test call to speak with the assistant.
                        </p>
                      </div>
                    ) : (
                      transcript.map((msg, index) => {
                        const isAgent = msg.role === "agent";
                        return (
                          <div 
                            key={index}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: isAgent ? "flex-start" : "flex-end",
                              maxWidth: "100%"
                            }}
                          >
                            <span style={{ 
                              fontSize: "0.7rem", 
                              fontWeight: 600, 
                              color: "var(--text-muted)", 
                              marginBottom: "3px",
                              textTransform: "uppercase",
                              paddingLeft: isAgent ? "4px" : "0",
                              paddingRight: isAgent ? "0" : "4px"
                            }}>
                              {isAgent ? "Suspension Assistant" : "You (Customer)"}
                            </span>
                            <div style={{
                              padding: "0.75rem 1rem",
                              borderRadius: "var(--border-radius-md)",
                              fontSize: "0.875rem",
                              lineHeight: "1.4",
                              maxWidth: "80%",
                              backgroundColor: isAgent ? "var(--carbon-dark)" : "#e2e8f0",
                              color: isAgent ? "var(--text-light)" : "var(--text-primary)",
                              border: isAgent ? "none" : "1px solid var(--carbon-border)",
                              boxShadow: "var(--shadow-sm)"
                            }}>
                              {msg.content}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={transcriptEndRef} />
                  </div>
                </div>

              </div>
            </div>

            {/* TRUST / VALUE PROP SECTION */}
            <section style={{ marginTop: "1rem" }}>
              <div className="features-grid" style={{ marginTop: 0 }}>
                
                <div className="feature-card">
                  <div className="feature-icon-wrapper">
                    <CheckCircle size={22} style={{ color: "var(--accent-red)" }} />
                  </div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.25rem", color: "var(--carbon-dark)" }}>
                    Browser Based
                  </h3>
                  <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                    No software download required. Runs directly in your browser using secure WebRTC.
                  </p>
                </div>

                <div className="feature-card">
                  <div className="feature-icon-wrapper">
                    <CheckCircle size={22} style={{ color: "var(--accent-red)" }} />
                  </div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.25rem", color: "var(--carbon-dark)" }}>
                    No Number Required
                  </h3>
                  <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                    Protect your privacy. Speak with our agent instantly without entering your phone number.
                  </p>
                </div>

                <div className="feature-card">
                  <div className="feature-icon-wrapper">
                    <CheckCircle size={22} style={{ color: "var(--accent-red)" }} />
                  </div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.25rem", color: "var(--carbon-dark)" }}>
                    Real-Time AI
                  </h3>
                  <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                    Conversational latency below 1 second for a natural voice conversation flow.
                  </p>
                </div>

                <div className="feature-card">
                  <div className="feature-icon-wrapper">
                    <CheckCircle size={22} style={{ color: "var(--accent-red)" }} />
                  </div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.25rem", color: "var(--carbon-dark)" }}>
                    Quick Pre-Test
                  </h3>
                  <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: "1.4" }}>
                    Built for immediate validation and fitment tests before standard phone deployment.
                  </p>
                </div>

              </div>
            </section>

            {/* BRAND LIST */}
            <section style={{ 
              textAlign: "center", 
              padding: "2rem 0", 
              borderTop: "1px solid var(--carbon-border)", 
              borderBottom: "1px solid var(--carbon-border)",
              marginTop: "1.5rem"
            }}>
              <span style={{ 
                fontSize: "0.75rem", 
                fontWeight: 700, 
                textTransform: "uppercase", 
                letterSpacing: "0.15em", 
                color: "var(--text-muted)",
                display: "block",
                marginBottom: "1rem"
              }}>
                Supported Performance Brands
              </span>
              <div style={{ 
                display: "flex", 
                flexWrap: "wrap", 
                justifyContent: "center", 
                gap: "1.5rem 2.5rem", 
                fontSize: "0.9rem", 
                fontWeight: 700, 
                color: "var(--carbon-medium)" 
              }}>
                <span>BC RACING</span>
                <span>KW SUSPENSIONS</span>
                <span>FORTUNE AUTO</span>
                <span>ÖHLINS</span>
                <span>BILSTEIN</span>
                <span>TEIN</span>
                <span>FEAL SUSPENSION</span>
                <span>KSPORT</span>
              </div>
            </section>

          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer style={{ 
        borderTop: "1px solid var(--carbon-border)", 
        backgroundColor: "var(--carbon-dark)", 
        color: "#9ca3af",
        padding: "2rem 0",
        fontSize: "0.85rem",
        textAlign: "center"
      }}>
        <div className="container">
          <p style={{ fontWeight: 600, color: "#ffffff", marginBottom: "0.5rem" }}>
            Coilovers.com AI Agent Test Page
          </p>
          <p>© {new Date().getFullYear()} Coilovers.com. All performance rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
