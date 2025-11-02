'use client'

import { useState, useEffect } from 'react'
import * as nacl from 'tweetnacl'
import { encodeBase64, decodeBase64 } from 'tweetnacl-util'

interface Message {
  id: string
  content: string
  encrypted: string
  sender: string
  timestamp: number
}

export default function Home() {
  const [keyPair, setKeyPair] = useState<nacl.BoxKeyPair | null>(null)
  const [recipientPublicKey, setRecipientPublicKey] = useState('')
  const [messageText, setMessageText] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    // Check if keys exist in localStorage
    const savedKeys = localStorage.getItem('keyPair')
    if (savedKeys) {
      const { publicKey, secretKey } = JSON.parse(savedKeys)
      setKeyPair({
        publicKey: Uint8Array.from(Object.values(publicKey)),
        secretKey: Uint8Array.from(Object.values(secretKey))
      })
      setStatus('Keys loaded from storage')
    }

    // Load messages from localStorage
    const savedMessages = localStorage.getItem('messages')
    if (savedMessages) {
      setMessages(JSON.parse(savedMessages))
    }
  }, [])

  const generateKeyPair = () => {
    const newKeyPair = nacl.box.keyPair()
    setKeyPair(newKeyPair)

    // Save to localStorage
    localStorage.setItem('keyPair', JSON.stringify({
      publicKey: Array.from(newKeyPair.publicKey),
      secretKey: Array.from(newKeyPair.secretKey)
    }))

    setStatus('New key pair generated successfully!')
    setTimeout(() => setStatus(''), 3000)
  }

  const encryptMessage = () => {
    if (!keyPair || !recipientPublicKey || !messageText) {
      setError('Please generate keys, enter recipient public key, and message text')
      setTimeout(() => setError(''), 3000)
      return
    }

    try {
      const recipientKey = decodeBase64(recipientPublicKey)
      const nonce = nacl.randomBytes(24)
      const messageUint8 = new TextEncoder().encode(messageText)

      const encrypted = nacl.box(
        messageUint8,
        nonce,
        recipientKey,
        keyPair.secretKey
      )

      const fullMessage = new Uint8Array(nonce.length + encrypted.length)
      fullMessage.set(nonce)
      fullMessage.set(encrypted, nonce.length)

      const encryptedBase64 = encodeBase64(fullMessage)

      const newMessage: Message = {
        id: Date.now().toString(),
        content: messageText,
        encrypted: encryptedBase64,
        sender: encodeBase64(keyPair.publicKey),
        timestamp: Date.now()
      }

      const updatedMessages = [newMessage, ...messages]
      setMessages(updatedMessages)
      localStorage.setItem('messages', JSON.stringify(updatedMessages))

      setMessageText('')
      setStatus('Message encrypted and posted!')
      setTimeout(() => setStatus(''), 3000)
    } catch (err) {
      setError('Encryption failed: Invalid recipient public key')
      setTimeout(() => setError(''), 3000)
    }
  }

  const decryptMessage = (encrypted: string, senderPublicKey: string) => {
    if (!keyPair) return 'No keys available'

    try {
      const messageWithNonce = decodeBase64(encrypted)
      const nonce = messageWithNonce.slice(0, 24)
      const message = messageWithNonce.slice(24)
      const senderKey = decodeBase64(senderPublicKey)

      const decrypted = nacl.box.open(
        message,
        nonce,
        senderKey,
        keyPair.secretKey
      )

      if (!decrypted) {
        return 'Decryption failed: Not intended for you'
      }

      return new TextDecoder().decode(decrypted)
    } catch (err) {
      return 'Decryption failed: Invalid message'
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setStatus('Copied to clipboard!')
    setTimeout(() => setStatus(''), 2000)
  }

  const clearMessages = () => {
    setMessages([])
    localStorage.removeItem('messages')
    setStatus('All messages cleared')
    setTimeout(() => setStatus(''), 2000)
  }

  return (
    <div className="container">
      <div className="header">
        <h1>🔐 E2E Social</h1>
        <p>End-to-end encrypted social media platform using NaCl cryptography</p>
      </div>

      <div className="key-section">
        <h2>Your Encryption Keys</h2>
        {!keyPair ? (
          <>
            <p style={{ marginBottom: '15px', color: '#666', fontSize: '14px' }}>
              Generate your key pair to start using the app
            </p>
            <button className="button" onClick={generateKeyPair}>
              Generate Key Pair
            </button>
          </>
        ) : (
          <>
            <div className="input-group">
              <label>Your Public Key (share this with others):</label>
              <div className="key-display">{encodeBase64(keyPair.publicKey)}</div>
              <button
                className="button button-secondary"
                onClick={() => copyToClipboard(encodeBase64(keyPair.publicKey))}
              >
                Copy Public Key
              </button>
            </div>
            <div className="info-box">
              ℹ️ Your private key is stored securely in your browser. Never share it with anyone!
            </div>
          </>
        )}
        {status && <div className="status">{status}</div>}
        {error && <div className="error">{error}</div>}
      </div>

      {keyPair && (
        <>
          <div className="key-section">
            <h2>Post Encrypted Message</h2>
            <div className="input-group">
              <label>Recipient&apos;s Public Key:</label>
              <input
                type="text"
                value={recipientPublicKey}
                onChange={(e) => setRecipientPublicKey(e.target.value)}
                placeholder="Paste recipient's public key here"
              />
            </div>
            <div className="input-group">
              <label>Your Message:</label>
              <textarea
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Type your secret message..."
              />
            </div>
            <button className="button" onClick={encryptMessage}>
              Encrypt & Post Message
            </button>
          </div>

          <div className="messages-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2>Messages Feed</h2>
              {messages.length > 0 && (
                <button className="button button-secondary" onClick={clearMessages}>
                  Clear All
                </button>
              )}
            </div>

            {messages.length === 0 ? (
              <p style={{ color: '#666', textAlign: 'center', padding: '20px' }}>
                No messages yet. Post your first encrypted message!
              </p>
            ) : (
              messages.map((msg) => {
                const decrypted = decryptMessage(msg.encrypted, msg.sender)
                const isFromMe = msg.sender === encodeBase64(keyPair.publicKey)

                return (
                  <div key={msg.id} className="message encrypted">
                    <div className="message-header">
                      <span>{isFromMe ? '👤 You' : '👤 Other User'}</span>
                      <span>{new Date(msg.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="message-content">
                      <strong>Decrypted:</strong> {decrypted}
                    </div>
                    <details style={{ marginTop: '10px' }}>
                      <summary style={{ cursor: 'pointer', color: '#666', fontSize: '12px' }}>
                        Show encrypted data
                      </summary>
                      <div className="message-encrypted" style={{ marginTop: '8px' }}>
                        {msg.encrypted}
                      </div>
                    </details>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}

      <div className="warning" style={{ marginTop: '20px' }}>
        <strong>🔒 Security Features:</strong>
        <ul style={{ marginLeft: '20px', marginTop: '8px' }}>
          <li>End-to-end encryption using NaCl (TweetNaCl)</li>
          <li>Public-key cryptography (Curve25519, XSalsa20, Poly1305)</li>
          <li>Keys stored locally in your browser only</li>
          <li>Messages can only be decrypted by intended recipients</li>
          <li>No server-side storage or logging</li>
        </ul>
      </div>
    </div>
  )
}
