import { z } from "zod";
import Resource from "../models/Resource.js";
import Conversation from "../models/Conversation.js";
import { ragService } from "../services/ragService.js";
import { ApiError } from "../utils/ApiError.js";

const chatSchema = z.object({
  conversationId: z.string().optional(),
  question: z.string().trim().min(1).max(2000),
  resourceIds: z.array(z.string()).max(50).default([]),
  beginnerFriendly: z.boolean().default(false),
});

/** POST /chat — grounded answer over authorized ready resources */
export async function chatWithTutor(req, res, next) {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message || "Invalid chat request");
    }
    const { conversationId, question, resourceIds, beginnerFriendly } = parsed.data;
    const userId = req.user.userId;

    let conversation = null;
    if (conversationId) {
      conversation = await Conversation.findOne({ _id: conversationId, userId });
      if (!conversation) {
        throw new ApiError(404, "Conversation not found");
      }
    }

    const requestedIds = resourceIds.length
      ? resourceIds
      : conversation?.resourceIds?.map((id) => id.toString()) || [];

    let allowedResources;
    if (requestedIds.length) {
      allowedResources = await Resource.find({
        _id: { $in: requestedIds },
        userId,
        status: "ready",
      }).select("_id title");
      if (allowedResources.length !== new Set(requestedIds).size) {
        throw new ApiError(404, "One or more selected resources are unavailable");
      }
    } else {
      allowedResources = await Resource.find({ userId, status: "ready" }).select("_id title").limit(50);
    }

    const allowedIds = allowedResources.map((r) => r._id.toString());
    const history = (conversation?.messages || []).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const result = await ragService.chat({
      userId,
      question,
      resourceIds: allowedIds,
      history,
      beginnerFriendly,
    });

    const userMessage = { role: "user", content: question, sources: [] };
    const assistantMessage = {
      role: "assistant",
      content: result.answer,
      sources: result.sources || [],
    };

    if (conversation) {
      conversation.messages.push(userMessage, assistantMessage);
      if (resourceIds.length) conversation.resourceIds = allowedResources.map((r) => r._id);
      await conversation.save();
    } else {
      conversation = await Conversation.create({
        userId,
        title: question.slice(0, 60),
        resourceIds: allowedResources.map((r) => r._id),
        messages: [userMessage, assistantMessage],
      });
    }

    res.json({
      success: true,
      conversation,
      answer: result.answer,
      sources: result.sources || [],
    });
  } catch (err) {
    next(err);
  }
}

/** GET /conversations */
export async function listConversations(req, res, next) {
  try {
    const conversations = await Conversation.find({ userId: req.user.userId })
      .select("title resourceIds updatedAt createdAt")
      .sort({ updatedAt: -1 })
      .limit(50);
    res.json({ success: true, conversations });
  } catch (err) {
    next(err);
  }
}

/** GET /conversations/:id */
export async function getConversation(req, res, next) {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      userId: req.user.userId,
    });
    if (!conversation) {
      throw new ApiError(404, "Conversation not found");
    }
    res.json({ success: true, conversation });
  } catch (err) {
    next(err);
  }
}

/** PATCH /conversations/:id — rename */
export async function renameConversation(req, res, next) {
  try {
    const { title } = req.body || {};
    if (typeof title !== "string" || !title.trim()) {
      throw new ApiError(400, "Title is required");
    }
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { title: title.trim().slice(0, 120) },
      { new: true }
    );
    if (!conversation) {
      throw new ApiError(404, "Conversation not found");
    }
    res.json({ success: true, conversation });
  } catch (err) {
    next(err);
  }
}

/** DELETE /conversations/:id */
export async function deleteConversation(req, res, next) {
  try {
    const conversation = await Conversation.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.userId,
    });
    if (!conversation) {
      throw new ApiError(404, "Conversation not found");
    }
    res.json({ success: true, message: "Conversation deleted" });
  } catch (err) {
    next(err);
  }
}
