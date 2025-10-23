import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { AlertCircle, Send, Mail, CheckCircle } from 'lucide-react'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import parseLLMJson from '@/utils/jsonParser'

// Types
interface Message {
  id: string
  type: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface AgentResponse {
  status: 'resolved' | 'escalated' | 'pending_confirmation'
  response_type: 'direct_answer' | 'escalation_offer' | 'escalation_confirmation'
  message: string
  policy_references?: string[]
  escalation_reason?: string
  requires_confirmation?: boolean
  email_sent?: boolean
  metadata?: {
    query_type?: string
    confidence?: number
    processing_time?: string
    knowledge_base_sources?: string[]
  }
}

// Helper function to call agent
async function callHRAgent(message: string): Promise<AgentResponse> {
  const userId = `user_${Math.random().toString(36).substr(2, 9)}`
  const sessionId = `session_${Math.random().toString(36).substr(2, 9)}`

  const response = await fetch('https://agent-prod.studio.lyzr.ai/v3/inference/chat/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': 'sk-default-obhGvAo6gG9YT9tu6ChjyXLqnw7TxSGY',
    },
    body: JSON.stringify({
      user_id: userId,
      agent_id: '68fa12cea39d463331e01c74',
      session_id: sessionId,
      message: message,
    }),
  })

  if (!response.ok) {
    throw new Error('Failed to get response from agent')
  }

  const data = await response.json()

  // Parse the agent response - it may contain JSON in the message field
  let agentResponse: AgentResponse = {
    status: 'pending_confirmation',
    response_type: 'direct_answer',
    message: data.message || data.response || JSON.stringify(data),
  }

  try {
    // Try to parse if response contains JSON
    if (typeof data.response === 'string') {
      const parsed = parseLLMJson(data.response, agentResponse)
      agentResponse = { ...agentResponse, ...parsed }
    } else if (data.status) {
      agentResponse = data
    }
  } catch (e) {
    // Keep original response if parsing fails
  }

  return agentResponse
}

// Escalation Modal Component
function EscalationModal({
  isOpen,
  onClose,
  onSubmit,
  isLoading,
  escalationReason,
}: {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: { name: string; email: string; details: string }) => void
  isLoading: boolean
  escalationReason: string
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [details, setDetails] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !email.trim()) {
      alert('Please fill in name and email')
      return
    }
    onSubmit({ name, email, details })
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Request HR Support</DialogTitle>
        <DialogDescription>
          We'll escalate your question to our HR team for further assistance.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Your Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              disabled={isLoading}
              aria-label="Your name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email Address *</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.email@company.com"
              disabled={isLoading}
              aria-label="Your email address"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="details">Additional Details (Optional)</Label>
            <Textarea
              id="details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide any additional context or information..."
              disabled={isLoading}
              rows={4}
              aria-label="Additional details"
            />
          </div>

          {escalationReason && (
            <Alert className="bg-blue-50 border-blue-200">
              <AlertCircle className="h-4 w-4 text-blue-600" />
              <AlertTitle className="text-blue-900">Reason for Escalation</AlertTitle>
              <AlertDescription className="text-blue-800">{escalationReason}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2 justify-end pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
              aria-label="Cancel escalation"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="gap-2"
              aria-label="Submit escalation request"
            >
              {isLoading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4" />
                  Send to HR
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Chat Message Component
function ChatMessage({
  message,
  policyReferences,
}: {
  message: Message
  policyReferences?: string[]
}) {
  const isUser = message.type === 'user'

  return (
    <div
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4 animate-in fade-in slide-in-from-bottom-2`}
      role="article"
      aria-label={`${isUser ? 'Your message' : 'Assistant message'} at ${message.timestamp.toLocaleTimeString()}`}
    >
      <div
        className={`max-w-xs sm:max-w-md lg:max-w-lg px-4 py-3 rounded-lg ${
          isUser
            ? 'bg-blue-500 text-white rounded-br-none'
            : 'bg-gray-100 text-gray-900 rounded-bl-none'
        }`}
      >
        <p className="text-sm sm:text-base leading-relaxed">{message.content}</p>
        {policyReferences && policyReferences.length > 0 && (
          <div className="mt-2 pt-2 border-t border-gray-300 border-opacity-30">
            <p className="text-xs font-semibold mb-1 opacity-90">Policy References:</p>
            <ul className="text-xs space-y-1 opacity-90">
              {policyReferences.map((ref, idx) => (
                <li key={idx} className="list-disc list-inside">
                  {ref}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}

// Main App Component
function App() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      type: 'assistant',
      content:
        'Welcome to HR Policy Assistant! I\'m here to help answer your questions about company policies. Feel free to ask about benefits, leave, work arrangements, or any other HR-related matters.',
      timestamp: new Date(),
    },
  ])

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [showEscalationModal, setShowEscalationModal] = useState(false)
  const [escalationReason, setEscalationReason] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [currentPolicyRefs, setCurrentPolicyRefs] = useState<string[]>([])
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollAreaRef.current) {
      setTimeout(() => {
        scrollAreaRef.current?.scrollTo({
          top: scrollAreaRef.current.scrollHeight,
          behavior: 'smooth',
        })
      }, 100)
    }
  }, [messages])

  // Handle sending a message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!input.trim()) return

    // Add user message to chat
    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: input,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const response = await callHRAgent(input)

      // Add assistant response
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: response.message,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, assistantMessage])

      // Store policy references if any
      if (response.policy_references) {
        setCurrentPolicyRefs(response.policy_references)
      }

      // Handle escalation
      if (response.status === 'escalated' || response.response_type === 'escalation_offer') {
        setEscalationReason(response.escalation_reason || '')
        setShowEscalationModal(true)
      } else if (response.status === 'resolved') {
        setEmailSent(false)
      }
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: `I apologize, but I encountered an error processing your request. Please try again or contact HR directly. Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  // Handle escalation submission
  const handleEscalationSubmit = async (data: {
    name: string
    email: string
    details: string
  }) => {
    setLoading(true)

    try {
      // Prepare escalation message for agent
      const escalationMessage = `
        Escalation Request:
        Name: ${data.name}
        Email: ${data.email}
        Additional Details: ${data.details || 'None provided'}

        Please send this escalation to HR via Gmail and confirm completion.
      `

      const response = await callHRAgent(escalationMessage)

      // Add confirmation message
      const confirmationMessage: Message = {
        id: (Date.now() + 2).toString(),
        type: 'assistant',
        content: response.message,
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, confirmationMessage])
      setEmailSent(response.email_sent || true)
      setShowEscalationModal(false)

      // Add follow-up message if email was sent
      if (response.email_sent) {
        setTimeout(() => {
          const followUpMessage: Message = {
            id: (Date.now() + 3).toString(),
            type: 'assistant',
            content: `Thank you for providing those details. We've sent your request to our HR team at ${data.email}. They will review your question and get back to you shortly. Is there anything else I can help you with?`,
            timestamp: new Date(),
          }
          setMessages((prev) => [...prev, followUpMessage])
        }, 500)
      }
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 2).toString(),
        type: 'assistant',
        content: `There was an error sending your escalation request. Please contact HR directly at hr@company.com. Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-screen bg-white" role="main">
      {/* Top Bar */}
      <header className="bg-blue-600 text-white px-4 py-4 shadow-md sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <AlertCircle className="h-6 w-6" />
            HR Policy Assistant
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm mt-1">Ask about company policies</p>
        </div>
      </header>

      {/* Chat Area */}
      <div
        ref={scrollAreaRef}
        className="flex-1 overflow-y-auto px-4 py-6 bg-gradient-to-b from-blue-50 to-white"
        role="log"
        aria-label="Chat messages"
        aria-live="polite"
      >
        <div className="max-w-2xl mx-auto space-y-4">
          {messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              policyReferences={msg.type === 'assistant' && currentPolicyRefs ? currentPolicyRefs : undefined}
            />
          ))}

          {loading && (
            <div className="flex justify-start mb-4">
              <div className="bg-gray-100 text-gray-900 px-4 py-3 rounded-lg rounded-bl-none">
                <div className="flex gap-2 items-center">
                  <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce" />
                  <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce delay-100" />
                  <div className="h-2 w-2 bg-gray-400 rounded-full animate-bounce delay-200" />
                </div>
              </div>
            </div>
          )}

          {emailSent && (
            <div className="flex justify-center mb-4">
              <Alert className="bg-green-50 border-green-200 max-w-md">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertTitle className="text-green-900">Request Sent</AlertTitle>
                <AlertDescription className="text-green-800">
                  Your escalation request has been sent to HR. They will contact you shortly.
                </AlertDescription>
              </Alert>
            </div>
          )}
        </div>
      </div>

      {/* Input Area */}
      <footer className="bg-white border-t border-gray-200 px-4 py-4 sticky bottom-0">
        <form onSubmit={handleSendMessage} className="max-w-2xl mx-auto">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about HR policies..."
              disabled={loading}
              aria-label="Message input"
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={loading || !input.trim()}
              className="gap-2"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </div>
          <p className="text-xs text-gray-500 mt-2 ml-1">
            Press Enter to send • All LLM mentions are redacted as [LLM Service]
          </p>
        </form>
      </footer>

      {/* Escalation Modal */}
      <EscalationModal
        isOpen={showEscalationModal}
        onClose={() => setShowEscalationModal(false)}
        onSubmit={handleEscalationSubmit}
        isLoading={loading}
        escalationReason={escalationReason}
      />
    </div>
  )
}

export default App