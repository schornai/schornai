import { getActivities } from "@schornio/aibox-realtime/documents/activity/getActivities";
import { limitChatReadResult } from "@schornio/aibox-realtime/platform/chatReadPage";
import { setActivityLabel } from "@schornio/aibox-realtime/documents/activity/setActivityLabel";
import { waitForFileProcessing } from "@schornio/aibox-realtime/documents/storage/waitForFileProcessing";
import { transcribeVoiceMessage } from "./transcribeVoiceMessage.ts";
import { limitWebFetchResult } from "@schornio/aibox-database/chat/limitWebFetchResult";
import { getDocumentRepositories } from "@schornio/aibox-database/documentRepositories/getDocumentRepositories";
import { requireStorageAccess } from "@schornio/aibox-database/storage/requireStorageAccess";
import { storageToAgentPath } from "@schornio/aibox-database/storage/_utils/storageToAgentPath";
import {
  type PlatformAccessLevel,
  requirePlatformAccess,
} from "@schornio/aibox-database/mcp/platformAccess";
import {
  ServerBatchRealtimeProvider,
  ServerRealtimeProvider,
} from "@schornio/aibox-realtime/server/ServerRealtimeProvider";
import {
  createUIMessageStream,
  isStepCount,
  readUIMessageStream,
  toUIMessageStream,
} from "ai";
import type { LanguageModelUsage } from "ai";
import type { ContextCompressionListener } from "@schornio/aibox-realtime/models/withContextCompression";
import type { Activity } from "@schornio/aibox-realtime/documents/activity/_types";
import { AgentToolSession } from "./AgentToolSession.ts";
import type { ChatMessage } from "@schornio/aibox-database/chat/_types";
import { ServerRealtimeWebsocketProvider } from "@schornio/aibox-realtime/server/ServerRealtimeWebsocketProvider";
import { StorageSession } from "@schornio/aibox-database/storage/_utils/StorageSession";
import type { SupabaseClient } from "@schornio/aibox-database/_shared/_types";
import { TaskQueue } from "@schornio/aibox-realtime/documents/taskQueue/TaskQueue";
import { addChatMessage } from "@schornio/aibox-realtime/documents/chat/addChatMessage";
import { prepareAgentRun } from "./prepareAgentRun.ts";
import { claimNextChatCurrentMessage } from "@schornio/aibox-realtime/documents/chatCurrentMessage/claimNextChatCurrentMessage";
import { convertToModelMessages } from "ai";
import { getActivitiesDocumentName } from "@schornio/aibox-realtime/documents/activity/_utils";
import { resolveChatAgent } from "@schornio/aibox-realtime/documents/chat/resolveChatAgent";
import { getAllowedUserIdsByDocumentName } from "@schornio/aibox-realtime/_lib/getAllowedUserIdsByDocumentName";
import { getChat } from "@schornio/aibox-realtime/documents/chat/getChat";
import { getChatCurrentMessageBatch } from "@schornio/aibox-realtime/documents/chatCurrentMessage/getChatCurrentMessageBatch";
import { getChatCurrentMessageDocumentName } from "@schornio/aibox-realtime/documents/chatCurrentMessage/_utils";
import { getChatDocumentName } from "@schornio/aibox-realtime/documents/chat/_utils";
import { getChatInteraction } from "@schornio/aibox-realtime/documents/chat/getChatInteraction";
import { createDelegationTools, finishHandoff } from "./agentDelegation.ts";
import { getAgentById } from "@schornio/aibox-database/agent/getAgentById";
import { getWorkerAuthorization } from "@schornio/aibox-database/auth/getWorkerAuthorization";
import { isDeepStrictEqual } from "node:util";
import { loadMessageFiles } from "@schornio/aibox-database/chat/loadMessageFiles";
import { respondToToolApproval } from "@schornio/aibox-realtime/documents/chat/respondToToolApproval";
import { setChatState } from "@schornio/aibox-realtime/documents/chat/setChatState";
import { streamText } from "ai-sdk-ollama";
import { updateChatMessage } from "@schornio/aibox-realtime/documents/chat/updateChatMessage";
import { finalizeInterruptedToolInputs } from "@schornio/aibox-realtime/documents/chat/finalizeInterruptedToolInputs";
import { upsertActivity } from "@schornio/aibox-realtime/documents/activity/upsertActivity";

export async function chatWorker({
  concurrency,
  supabaseServiceRole,
  token,
  workerIdentifier,
}: {
  concurrency?: number;
  supabaseServiceRole: SupabaseClient;
  token: string;
  workerIdentifier: string;
}) {
  const websocketProvider = new ServerRealtimeWebsocketProvider();
  const serverToken = ServerRealtimeProvider.getServerToken(token);

  const taskQueue = new TaskQueue("chat", {
    concurrency,
    capabilities: [],
    serverToken,
    websocketProvider,
    workerIdentifier,
  });

  await taskQueue.handleTask(
    async (claimedTask, abortSignal, queue, whileWaiting) => {
      const chatDocumentName = getChatDocumentName({
        activityId: claimedTask.parameters.activityId,
        agentId: claimedTask.parameters.agentId,
      });

      await using chat = new ServerRealtimeProvider({
        documentName: chatDocumentName,
        serverToken,
        websocketProvider,
      });

      await using currentChatMessage = new ServerRealtimeProvider({
        documentName: getChatCurrentMessageDocumentName({
          activityId: claimedTask.parameters.activityId,
          agentId: claimedTask.parameters.agentId,
        }),
        serverToken,
        websocketProvider,
      });

      const allowedUserIds = await getAllowedUserIdsByDocumentName(
        chatDocumentName,
        { abortSignal, supabase: supabaseServiceRole },
      );

      await using activites = new ServerBatchRealtimeProvider({
        documentNames: allowedUserIds.map((userId) =>
          getActivitiesDocumentName({ userId }),
        ),
        serverToken,
        websocketProvider,
      });

      await Promise.all([
        chat.waitForSynced({ abortSignal }),
        currentChatMessage.waitForSynced({ abortSignal }),
        activites.waitForSynced({ abortSignal }),
      ]);

      try {
        const activityContent: Activity["content"] = {
          chatbotId: claimedTask.parameters.agentId,
          type: "chat",
        };

        const assertGenerationActive = (allowFinalPartialAnswer = false) => {
          if (
            !allowFinalPartialAnswer ||
            (abortSignal.reason instanceof Error &&
              abortSignal.reason.message === "TASK_LEASE_LOST")
          )
            abortSignal.throwIfAborted();
          const state = chat.document.getMap("state");
          if (
            (state.has("generationId") &&
              state.get("generationId") !== claimedTask.id) ||
            ["idle", "error"].includes(String(state.get("type")))
          )
            throw new DOMException("Generation no longer active", "AbortError");
        };
        // Check before consuming a draft. Use the same reduced claims for RLS,
        // voice tasks, mounted tools and delegated platform operations.
        const authorizeInput = async (
          saved = claimedTask.parameters.userClaims,
          inherited = claimedTask.parameters.databaseEditorWorkspaces,
          ceiling?: PlatformAccessLevel,
        ) => {
          assertGenerationActive();
          const { userId, agentId } = claimedTask.parameters;
          if (!allowedUserIds.includes(userId))
            throw new Error("NOT_AUTHORIZED");
          try {
            const {
              claims: userClaims,
              taskAuthorization,
              createClient,
              level,
              databaseEditorWorkspaces,
            } = await getWorkerAuthorization(userId, saved, {
              ceiling,
              databaseEditorWorkspaces: inherited,
              supabaseServiceRole,
            });
            const supabase = await createClient();
            const agent = await getAgentById(agentId, {
              abortSignal,
              supabase,
            });
            requirePlatformAccess(
              userClaims,
              "admin",
              "user",
              agent.workspaceId,
            );
            return {
              agent,
              taskAuthorization,
              databaseEditorWorkspaces,
              level,
              supabase,
              userClaims,
            };
          } catch {
            abortSignal.throwIfAborted();
            throw new Error("NOT_AUTHORIZED");
          }
        };
        const claimNextInput = () => {
          assertGenerationActive();
          return claimNextChatCurrentMessage(currentChatMessage.document, {
            awaitingApproval:
              getChatInteraction(
                getChat(chat.document).messages?.toArray() ?? [],
              ).type === "tool-approval",
          });
        };
        let access = await authorizeInput();
        assertGenerationActive();
        const lastMessage = getChat(chat.document).messages?.toArray().at(-1);
        // A failed transcription is retried against the same history entry.
        const unfinishedVoice =
          claimedTask.parameters.retry &&
          lastMessage?.role === "user" &&
          !lastMessage.parts.some((part) => part.type === "text")
            ? lastMessage.parts.find((part) => part.type === "data-voice")?.data
            : undefined;
        const voice = claimedTask.parameters.voice ?? unfinishedVoice;
        const voiceMessage: ChatMessage | undefined = voice
          ? {
              id:
                unfinishedVoice && lastMessage
                  ? lastMessage.id
                  : claimedTask.id,
              role: "user",
              parts: [{ type: "data-voice", data: voice }],
              metadata: {
                thinking: unfinishedVoice
                  ? lastMessage?.metadata?.thinking
                  : claimedTask.parameters.thinking,
              },
            }
          : undefined;

        let claimedCurrentChatMessage:
          | ReturnType<typeof claimNextInput>
          | { content: { type: "retry" | "handoff"; thinking?: boolean } } =
          voice
            ? undefined
            : claimedTask.parameters.retry
              ? { content: { type: "retry" } }
              : claimNextInput();

        setChatState(chat.document, {
          generationId: claimedTask.id,
          claimedAtISO: claimedTask.claimedAtISO,
          claimedWorkerId: workerIdentifier,
          type: "generating",
        });
        activites.batch(
          upsertActivity,
          {
            content: activityContent,
            id: claimedTask.parameters.activityId,
            state: "running",
          },
          {
            labelOnInsert:
              claimedCurrentChatMessage?.content.type === "text"
                ? claimedCurrentChatMessage.content.text
                : voice?.path,
          },
        );

        if (voice && voiceMessage) {
          updateChatMessage(chat.document, voiceMessage);
          await chat.waitForSynced({ abortSignal });
          const text = await transcribeVoiceMessage(
            voice.path,
            { ...claimedTask.parameters, userClaims: access.userClaims },
            {
              abortSignal,
              serverToken,
              supabase: access.supabase,
              websocketProvider,
            },
          );
          access = await authorizeInput();
          assertGenerationActive();
          // Replace only the provisional title of a conversation started by this recording.
          for (const doc of activites.documents) {
            const activity = getActivities(doc).activities.get(
              claimedTask.parameters.activityId,
            );
            if (activity?.label === voice.path)
              setActivityLabel(doc, activity.id, text.slice(0, 500), true);
          }
          claimedCurrentChatMessage = {
            id: voiceMessage.id,
            state: "claimed",
            content: {
              type: "text",
              text,
              thinking: voiceMessage.metadata?.thinking,
            },
          };
        }

        while (claimedCurrentChatMessage) {
          abortSignal.throwIfAborted();
          const {
            userClaims,
            supabase,
            agent: mainAgent,
            databaseEditorWorkspaces,
          } = access;
          const { content: messageContent } = claimedCurrentChatMessage;

          if (messageContent.type === "text") {
            const { text: message, files } = messageContent;

            const chatMessage: ChatMessage = {
              id: crypto.randomUUID(),
              parts: [
                {
                  text: message?.toString() ?? "",
                  type: "text",
                },
                ...(files?.map((file) => ({
                  data: {
                    id: file.path,
                    name: file.name,
                    type: file.file ? file.type : "application/octet-stream",
                    url: file.path,
                    attachment: file.attachment,
                  },
                  type: "data-file" as const,
                })) ?? []),
              ],
              role: "user",
            };

            if (voiceMessage) {
              updateChatMessage(chat.document, {
                ...voiceMessage,
                parts: [...voiceMessage.parts, ...chatMessage.parts],
              });
            } else addChatMessage(chat.document, chatMessage);
          }

          if (messageContent.type === "tool-approval") {
            respondToToolApproval(chat.document, messageContent);
            if (
              getChatInteraction(
                getChat(chat.document).messages?.toArray() ?? [],
              ).type === "tool-approval"
            ) {
              await currentChatMessage.waitForSynced();
              claimedCurrentChatMessage = claimNextInput();
              continue;
            }
          }

          const { messages: yMessages } = getChat(chat.document);
          const history: ChatMessage[] = (yMessages?.toArray() ?? [])
            .filter(
              (message) =>
                !message.parts.some((part) => part.type === "data-voice") ||
                message.parts.some((part) => part.type === "text"),
            )
            .map((message) => {
              const finalized = finalizeInterruptedToolInputs(message);
              if (finalized !== message)
                updateChatMessage(chat.document, finalized);
              // The SDK also uses this history to continue the last assistant
              // message. Bound legacy downloads and chat reads before it clones them.
              return {
                ...finalized,
                parts: finalized.parts.map((part) => {
                  if (
                    part.type === "tool-web-fetch" &&
                    part.state === "output-available"
                  )
                    return {
                      ...part,
                      output: limitWebFetchResult(part.output),
                    };
                  if (
                    (part.type === "tool-platform_chat_read" ||
                      (part.type === "dynamic-tool" &&
                        part.toolName === "platform_chat_read")) &&
                    part.state === "output-available"
                  )
                    return {
                      ...part,
                      output: limitChatReadResult(part.output),
                    };
                  return part;
                }),
              };
            });

          const { agent, messages, allowHandoff } = await resolveChatAgent(
            mainAgent,
            history,
            { abortSignal, supabase },
          );
          if (!allowHandoff)
            requirePlatformAccess(
              userClaims,
              "admin",
              "user",
              agent.workspaceId,
            );
          let handoffCallId: string | undefined;
          const repositories = messages.some((message) =>
            message.parts.some(
              (part) => part.type === "data-file" && part.data.attachment,
            ),
          )
            ? await getDocumentRepositories({ supabase })
            : [];
          const fileWait = new AbortController();
          const fileSignal = AbortSignal.any([
            abortSignal,
            fileWait.signal,
            AbortSignal.timeout(10 * 60_000),
          ]);
          const loadFiles = () =>
            loadMessageFiles(
              messages,
              new StorageSession({
                abortSignal,
                storage: {
                  activityId: claimedTask.parameters.activityId,
                  agentId: claimedTask.parameters.agentId,
                  type: "activity",
                },
                supabaseStorage: supabase.storage,
              }),
              {
                prepareCurrentFile: (file, session) =>
                  waitForFileProcessing(
                    queue,
                    session.storage,
                    file.url,
                    fileSignal,
                  ),
                resolveReference: async (file) => {
                  if (!file.attachment) return undefined;
                  try {
                    const agentPath = storageToAgentPath({
                      storage: file.attachment.storage,
                      path: file.url,
                      roles: agent.roles,
                      repositories,
                      agentId: claimedTask.parameters.agentId,
                      activityId: claimedTask.parameters.activityId,
                    });
                    if (!agentPath) return undefined;
                    await requireStorageAccess(
                      file.attachment.storage,
                      "read",
                      {
                        supabase,
                      },
                    );
                    return {
                      agentPath,
                      storageSession: new StorageSession({
                        storage: file.attachment.storage,
                        supabaseStorage: supabase.storage,
                        abortSignal,
                      }),
                    };
                  } catch {
                    return undefined;
                  }
                },
              },
            );
          const current = messages.at(-1);
          const withAttachments =
            current?.role === "user" &&
            current.parts.some((part) => part.type === "data-file");
          const loadedMessages = await (
            withAttachments ? whileWaiting(loadFiles) : loadFiles()
          ).finally(() => fileWait.abort());
          assertGenerationActive();
          const modelMessages = await convertToModelMessages(loadedMessages);

          const previousMetadata = messages.at(-1)?.metadata;
          const thinking =
            messageContent.thinking ??
            (messageContent.type !== "text"
              ? previousMetadata?.thinking
              : false) ??
            false;
          const resumedRole =
            messageContent.type !== "text" && previousMetadata?.roleId
              ? agent.roles.find((role) => role.id === previousMetadata.roleId)
              : undefined;
          if (
            messageContent.type !== "text" &&
            previousMetadata?.roleId &&
            !resumedRole
          )
            throw new Error("Agent role no longer available");
          const lastMessage = messages.at(-1);
          const timingStart = performance.now();
          let timingFirstResponse: number | undefined;
          let usage: LanguageModelUsage | undefined;
          let streamFailure: { error: unknown } | undefined;
          const responseStream = createUIMessageStream<ChatMessage>({
            originalMessages: messages,
            generateId: () => crypto.randomUUID(),
            onError: (error) => {
              streamFailure = { error };
              return error instanceof Error ? error.message : String(error);
            },
            execute: async ({ writer }) => {
              writer.write({ type: "start" });
              const onCompression: ContextCompressionListener = ({
                id,
                state,
              }) => {
                writer.write({
                  type: "data-contextCompression",
                  id,
                  data: { state },
                });
              };
              const { activityId, agentId, userId } = claimedTask.parameters;
              const modelOptions = {
                chat: { activityId, agentId },
                supabaseServiceRole,
                abortSignal,
                serverToken,
                websocketProvider,
              };
              const { role, settings } = await prepareAgentRun(
                agent,
                modelMessages,
                thinking,
                { ...modelOptions, onCompression },
                messages,
                resumedRole,
              );
              const context = {
                ...modelOptions,
                userId,
                userClaims,
                supabase,
                actingAgentId: agent.id,
                authorizeTools: async (ceiling?: PlatformAccessLevel) => {
                  // A long generation may outlive access to the chat, the
                  // agent's mounts, or a workspace. Start with this input's
                  // grants so a later promotion cannot widen the delegation.
                  const members = await getAllowedUserIdsByDocumentName(
                    chatDocumentName,
                    { abortSignal, supabase: supabaseServiceRole },
                  );
                  if (!members.includes(userId))
                    throw new Error("NOT_AUTHORIZED");
                  const fresh = await authorizeInput(
                    userClaims,
                    databaseEditorWorkspaces,
                    ceiling,
                  );
                  // The chat stays with its main agent, but the handed-off
                  // reply runs with the receiving agent's own role and tools.
                  const current = allowHandoff
                    ? fresh.agent
                    : (
                        await resolveChatAgent(fresh.agent, history, {
                          abortSignal,
                          supabase: fresh.supabase,
                        })
                      ).agent;
                  requirePlatformAccess(
                    fresh.userClaims,
                    "admin",
                    "user",
                    current.workspaceId,
                  );
                  const currentRole = current.roles.find(
                    ({ id }) => id === role.id,
                  );
                  if (
                    !currentRole ||
                    fresh.agent.workspaceId !== mainAgent.workspaceId ||
                    current.id !== agent.id ||
                    current.workspaceId !== agent.workspaceId ||
                    !isDeepStrictEqual(
                      currentRole.databaseMounts,
                      role.databaseMounts,
                    ) ||
                    !isDeepStrictEqual(
                      currentRole.toolPlatformAccess,
                      role.toolPlatformAccess,
                    ) ||
                    !isDeepStrictEqual(
                      currentRole.toolDelegation,
                      role.toolDelegation,
                    )
                  )
                    throw new Error("NOT_AUTHORIZED");
                  assertGenerationActive();
                  return {
                    claims: fresh.userClaims,
                    chatTaskAuthorization: fresh.taskAuthorization,
                    databaseEditorWorkspaces: fresh.databaseEditorWorkspaces,
                    level: fresh.level,
                    supabase: fresh.supabase,
                  };
                },
              };
              await using toolSession = new AgentToolSession(
                activityId,
                agentId,
                role,
                context,
              );
              writer.write({
                type: "message-metadata",
                messageMetadata: {
                  roleId: role.id,
                  roleName: role.name,
                  thinking,
                  ...(agent.id !== agentId && {
                    mcpServers: (role.mcps ?? []).map(({ id, name, url }) => ({
                      id,
                      name,
                      host: new URL(url).host,
                    })),
                  }),
                },
              });

              const { tools: delegation, directory } =
                await createDelegationTools(agent, role, {
                  abortSignal,
                  authorizeTools: context.authorizeTools,
                  supabase,
                  getInputBudget: settings.model.getInputBudget,
                  onHandoff: allowHandoff
                    ? (id) => {
                        handoffCallId = id;
                      }
                    : undefined,
                });
              const result = await streamText({
                ...settings,
                instructions: directory
                  ? `${settings.instructions}\n\n${directory}`
                  : settings.instructions,
                stopWhen: delegation["agent-handoff"]
                  ? [isStepCount(20), () => handoffCallId !== undefined]
                  : isStepCount(20),
                toolApproval: await toolSession.toolApproval(),
                tools: { ...(await toolSession.tools()), ...delegation },
              });

              writer.merge(
                toUIMessageStream({
                  stream: result.stream,
                  originalMessages: messages,
                  sendStart: false,
                  onError: (error) => {
                    // Expose only known application codes; keep provider errors sanitized.
                    if (
                      error instanceof Error &&
                      [
                        "CONTEXT_COMPRESSION_FAILED",
                        "CONTEXT_BUDGET_EXCEEDED",
                      ].includes(error.message)
                    )
                      return error.message;
                    return "An error occurred.";
                  },
                }),
              );
              usage = await result.usage;
            },
          });

          let latestChatMessage: ChatMessage | undefined = undefined;
          try {
            for await (const uiMessage of readUIMessageStream<ChatMessage>({
              // The SDK mutates its continuation state. Yjs-owned messages may
              // be frozen and must never be edited outside a document transaction.
              message:
                lastMessage?.role === "assistant"
                  ? structuredClone(lastMessage)
                  : undefined,
              stream: responseStream,
              terminateOnError: true,
            })) {
              assertGenerationActive(true);
              if (!timingFirstResponse) {
                timingFirstResponse = performance.now();
              }

              latestChatMessage = uiMessage;
              updateChatMessage(chat.document, latestChatMessage);
            }
          } catch (error) {
            throw streamFailure ? streamFailure.error : error;
          }

          if (latestChatMessage) {
            assertGenerationActive();
            const completed =
              handoffCallId !== undefined
                ? finishHandoff(latestChatMessage, handoffCallId)
                : latestChatMessage;
            // On failure the catch block recovers the last persisted stream
            // update, without committing a handoff from an interrupted step.
            if (
              finalizeInterruptedToolInputs(completed, {
                completedStream: true,
              }) !== completed
            )
              throw new Error(
                completed.parts.some(
                  (part) => "state" in part && part.state === "input-streaming",
                )
                  ? "TOOL_INPUT_INTERRUPTED"
                  : "An error occurred.",
              );
            const timingEnd = performance.now();
            const inputDuration = timingFirstResponse
              ? timingFirstResponse - timingStart
              : undefined;
            const outputDuration = timingFirstResponse
              ? timingEnd - timingFirstResponse
              : undefined;

            updateChatMessage(chat.document, {
              ...completed,
              metadata: {
                ...latestChatMessage.metadata,
                timing:
                  inputDuration && outputDuration
                    ? {
                        inputDuration,
                        outputDuration,
                        totalDuration: timingEnd - timingStart,
                      }
                    : undefined,
                usage,
              },
            });
            if (completed.parts.at(-1)?.type === "data-agentHandoff") {
              access = await authorizeInput(
                userClaims,
                databaseEditorWorkspaces,
              );
              claimedCurrentChatMessage = {
                content: { type: "handoff", thinking },
              };
              continue;
            }
          }

          await currentChatMessage.waitForSynced();
          if (voice || claimedTask.parameters.retry) break;
          if (getChatCurrentMessageBatch(currentChatMessage.document).length)
            access = await authorizeInput();
          claimedCurrentChatMessage = claimNextInput();
        }

        assertGenerationActive();
        setChatState(chat.document, {
          type: "idle",
        });
        activites.batch(upsertActivity, {
          id: claimedTask.parameters.activityId,
          state:
            getChatInteraction(getChat(chat.document).messages?.toArray() ?? [])
              .type === "tool-approval"
              ? "idle"
              : "success",
        });
      } catch (error) {
        const state = chat.document.getMap("state");
        // Recovery owns a lost lease. A late worker must not re-block the chat or
        // replace the state of a generation submitted after recovery.
        if (
          state.get("generationId") !== claimedTask.id ||
          !["queued", "generating", "aborting"].includes(
            String(state.get("type")),
          ) ||
          (abortSignal.aborted &&
            abortSignal.reason instanceof Error &&
            abortSignal.reason.message === "TASK_LEASE_LOST")
        )
          return;
        for (const message of getChat(chat.document).messages?.toArray() ??
          []) {
          const finalized = finalizeInterruptedToolInputs(message);
          if (finalized !== message)
            updateChatMessage(chat.document, finalized);
        }
        if (error instanceof Error && error.name === "AbortError") {
          // The Stop action releases the UI only after TaskQueue acknowledges
          // completion, which happens after these providers have been disposed.
          setChatState(chat.document, {
            generationId: claimedTask.id,
            type: abortSignal.aborted ? "aborting" : "idle",
          });
          if (!abortSignal.aborted)
            activites.batch(upsertActivity, {
              id: claimedTask.parameters.activityId,
              state: "idle",
            });
        } else {
          setChatState(chat.document, {
            error: error instanceof Error ? error.message : String(error),
            type: "error",
          });
          activites.batch(upsertActivity, {
            id: claimedTask.parameters.activityId,
            state: "error",
          });

          throw error;
        }
      }
    },
  );
}
