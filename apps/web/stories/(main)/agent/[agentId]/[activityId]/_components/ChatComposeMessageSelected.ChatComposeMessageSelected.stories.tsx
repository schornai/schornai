import { expect, userEvent, within } from "storybook/test";
import { openDisclosure } from "../../../../../../.storybook/interaction-helpers";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ChatComposeMessageSelected } from "../../../../../../app/(main)/agent/[agentId]/[activityId]/_components/ChatComposeMessageSelected";

const meta = {
  title: "Web/(main)/agent/[agentId]/[activityId]/ChatComposeMessageSelected",
  component: ChatComposeMessageSelected,
  args: {},
} satisfies Meta<typeof ChatComposeMessageSelected>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Empty: Story = { parameters: { scenario: "empty" } };
export const Pending: Story = { parameters: { scenario: "pending" } };
export const Error: Story = { parameters: { scenario: "error" } };
export const Success: Story = { parameters: { scenario: "success" } };
export const Opened: Story = { play: openDisclosure };
export const MessageQueued: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "queued",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "queued",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessagePaused: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "paused",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "paused",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessageSubmitted: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "submitted",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "submitted",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessageClaimed: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "claimed",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "claimed",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const MessageFinished: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: {
          id: "message-1",
          state: "finished",
          content: { type: "text", text: "Beispielnachricht", thinking: false },
        },
        messageBatch: [
          {
            id: "message-1",
            state: "finished",
            content: {
              type: "text",
              text: "Beispielnachricht",
              thinking: false,
            },
          },
        ],
      },
    },
  },
};
export const NoSelectedMessage: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        selectedCurrentMessage: undefined,
        messageBatch: [],
      },
    },
  },
};
export const Thinking: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        defaultThinking: true,
        selectedCurrentMessage: {
          id: "message-1",
          state: "queued",
          content: { type: "text", text: "Beispielnachricht", thinking: true },
        },
      },
    },
  },
};
export const SubmittedApproval: Story = {
  parameters: {
    contextFixtures: { useChatComposeMessage: { approvalSubmitted: true } },
  },
};
export const RetryApproval: Story = {
  parameters: {
    scenario: "error",
    contextFixtures: { useChatComposeMessage: { approvalSubmitted: true } },
  },
};

const report = {
  file: true,
  name: "Bericht.pdf",
  path: "Bericht.pdf",
  type: "application/pdf",
  size: 2048,
  createdAtISO: "2026-01-15T12:00:00Z",
  updatedAtISO: "2026-01-15T12:00:00Z",
} as const;
const fileMessage = {
  id: "file-message",
  state: "paused",
  content: { type: "text", text: "", files: [report] },
} as const;
export const ProcessingAttachment: Story = {
  parameters: {
    contextFixtures: {
      useFileUpload: { uploads: [] },
      useChatComposeMessage: {
        activity: undefined,
        selectedCurrentMessage: fileMessage,
        messageBatch: [fileMessage],
      },
      useStorageView: {
        pendingFilePaths: [report.path],
        unconfirmedFilePaths: [],
        itemGroups: [
          [
            "files",
            [
              {
                ...report,
                currentAction: { state: "processing", target: report },
              },
            ],
          ],
        ],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: /^(Senden|Send)$/ }),
    ).toBeEnabled();
    await expect(canvas.getByRole("textbox")).toHaveValue("");
    await expect(
      canvas.getByText(/Datei wird verarbeitet|File is being processed/i),
    ).toBeVisible();
  },
};

export const AttachmentMenu: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Dateien anhängen" }),
    );
    await within(document.body).findByRole("menuitem", {
      name: "Vorhandene Datei auswählen",
    });
  },
};
export const ExistingFilePicker: Story = {
  play: async (context) => {
    await AttachmentMenu.play!(context);
    await userEvent.click(
      within(document.body).getByRole("menuitem", {
        name: "Vorhandene Datei auswählen",
      }),
    );
    await within(document.body).findByRole("button", { name: "Projekte" });
  },
};

export const AdditionalFunctionsDisabled: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        additionalFunctions: {
          fileUpload: false,
          batch: false,
          disappearingChats: false,
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole("button", { name: "Dateien anhängen" }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole("button", { name: /Selbstlöschende Chats/ }),
    ).not.toBeInTheDocument();
    await expect(canvasElement.querySelector("svg.lucide-layers")).toBeNull();
  },
};
export const DisappearingChatsOn: Story = {
  parameters: {
    contextFixtures: {
      useChatComposeMessage: {
        expiration: { seconds: 43200, expiresAt: "2030-01-02T12:00:00Z" },
      },
    },
  },
};

export const MissingTranscriber: Story = {
  parameters: {
    contextFixtures: {
      useFileUpload: { uploads: [] },
      useChatComposeMessage: {
        activity: undefined,
        voiceStatus: "TRANSCRIBER_NOT_FOUND",
        selectedCurrentMessage: undefined,
        messageBatch: [],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(
        /Der zugeordnete Transkriptor fehlt|The assigned transcriber is missing/,
      ),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("button", {
        name: /^(Aufnehmen|Record)$/i,
      }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByRole("textbox")).toBeEnabled();
    await expect(
      canvas.getByRole("button", { name: /^(Senden|Send)$/i }),
    ).toBeDisabled();
  },
};

export const EmptyWithMicrophone: Story = {
  parameters: {
    contextFixtures: {
      useFileUpload: { uploads: [] },
      useChatComposeMessage: {
        activity: undefined,
        voiceStatus: "ready",
        selectedCurrentMessage: undefined,
        messageBatch: [],
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: /^(Aufnehmen|Record)$/i }),
    ).toBeEnabled();
    await expect(
      canvas.queryByRole("button", { name: /^(Senden|Send)$/i }),
    ).toBeNull();
  },
};

export const Focused: Story = {
  parameters: EmptyWithMicrophone.parameters,
  decorators: [
    (Story) => (
      <div className="p-2">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const input = canvas.getByRole("textbox");
    const composer = input.closest("form")!;
    await userEvent.click(input);
    await expect(input).toHaveFocus();
    await expect(getComputedStyle(input).outlineStyle).toBe("none");
    await expect(getComputedStyle(composer).outlineStyle).toBe("solid");
    await userEvent.tab();
    await expect(getComputedStyle(composer).outlineStyle).toBe("none");
    await expect(getComputedStyle(document.activeElement!).outlineStyle).toBe(
      "solid",
    );
    await userEvent.tab({ shift: true });
    await expect(input).toHaveFocus();
  },
};
