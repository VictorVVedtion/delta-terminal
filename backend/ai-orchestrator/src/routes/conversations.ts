import type { FastifyInstance } from 'fastify'

import { authPreHandler, getUserId } from '../services/auth.js'
import { conversationService } from '../services/conversation.js'

interface CreateConversationBody {
  title?: string
  systemPrompt?: string
  metadata?: Record<string, unknown>
}

interface AddMessageBody {
  role: 'user' | 'assistant'
  content: string
  metadata?: Record<string, unknown>
}

interface ListConversationsQuery {
  limit?: string
  offset?: string
}

interface GetMessagesQuery {
  limit?: string
  offset?: string
  includeSystem?: string
}

export async function conversationRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authPreHandler(true))

  fastify.get<{ Querystring: ListConversationsQuery }>('/conversations', async (request, reply) => {
    const userId = getUserId(request)
    const limit = parseInt(request.query.limit || '20', 10)
    const offset = parseInt(request.query.offset || '0', 10)

    const conversations = await conversationService.listConversations(userId, { limit, offset })

    return reply.send({
      success: true,
      data: conversations,
      pagination: { limit, offset },
    })
  })

  fastify.post<{ Body: CreateConversationBody }>('/conversations', async (request, reply) => {
    const userId = getUserId(request)
    const { title, systemPrompt, metadata } = request.body

    const conversation = await conversationService.createConversation(userId, {
      title,
      systemPrompt,
      metadata,
    })

    return reply.status(201).send({
      success: true,
      data: {
        id: conversation.id,
        title: conversation.title,
        createdAt: conversation.createdAt,
      },
    })
  })

  fastify.get<{ Params: { id: string } }>('/conversations/:id', async (request, reply) => {
    const conversationId = request.params.id
    const conversation = await conversationService.getConversation(conversationId)

    if (!conversation) {
      return reply.status(404).send({
        success: false,
        error: '会话不存在',
      })
    }

    const userId = getUserId(request)
    if (conversation.userId !== userId) {
      return reply.status(403).send({
        success: false,
        error: '无权访问此会话',
      })
    }

    return reply.send({
      success: true,
      data: {
        id: conversation.id,
        title: conversation.title,
        summary: conversation.summary,
        messageCount: conversation.messages.length,
        totalTokens: conversation.totalTokens,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        metadata: conversation.metadata,
      },
    })
  })

  fastify.delete<{ Params: { id: string } }>('/conversations/:id', async (request, reply) => {
    const conversationId = request.params.id
    const conversation = await conversationService.getConversation(conversationId)

    if (!conversation) {
      return reply.status(404).send({
        success: false,
        error: '会话不存在',
      })
    }

    const userId = getUserId(request)
    if (conversation.userId !== userId) {
      return reply.status(403).send({
        success: false,
        error: '无权删除此会话',
      })
    }

    await conversationService.deleteConversation(conversationId)

    return reply.send({
      success: true,
      message: '会话已删除',
    })
  })

  fastify.get<{ Params: { id: string }; Querystring: GetMessagesQuery }>(
    '/conversations/:id/messages',
    async (request, reply) => {
      const conversationId = request.params.id
      const limit = parseInt(request.query.limit || '50', 10)
      const offset = parseInt(request.query.offset || '0', 10)
      const includeSystem = request.query.includeSystem !== 'false'

      const conversation = await conversationService.getConversation(conversationId)

      if (!conversation) {
        return reply.status(404).send({
          success: false,
          error: '会话不存在',
        })
      }

      const userId = getUserId(request)
      if (conversation.userId !== userId) {
        return reply.status(403).send({
          success: false,
          error: '无权访问此会话',
        })
      }

      const messages = await conversationService.getMessages({
        conversationId,
        limit,
        offset,
        includeSystem,
      })

      return reply.send({
        success: true,
        data: messages,
        pagination: { limit, offset, total: conversation.messages.length },
      })
    }
  )

  fastify.post<{ Params: { id: string }; Body: AddMessageBody }>(
    '/conversations/:id/messages',
    async (request, reply) => {
      const conversationId = request.params.id
      const { role, content, metadata } = request.body

      if (!content || typeof content !== 'string') {
        return reply.status(400).send({
          success: false,
          error: 'content 是必填字段',
        })
      }

      if (role !== 'user' && role !== 'assistant') {
        return reply.status(400).send({
          success: false,
          error: 'role 必须是 user 或 assistant',
        })
      }

      const conversation = await conversationService.getConversation(conversationId)

      if (!conversation) {
        return reply.status(404).send({
          success: false,
          error: '会话不存在',
        })
      }

      const userId = getUserId(request)
      if (conversation.userId !== userId) {
        return reply.status(403).send({
          success: false,
          error: '无权操作此会话',
        })
      }

      const message = await conversationService.addMessage({
        conversationId,
        message: { role, content, metadata },
      })

      if (!message) {
        return reply.status(500).send({
          success: false,
          error: '添加消息失败',
        })
      }

      return reply.status(201).send({
        success: true,
        data: message,
      })
    }
  )
}
