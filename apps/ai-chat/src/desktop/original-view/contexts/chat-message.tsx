import { useAtomCallback } from 'jotai/utils';
import React, { createContext, type ReactNode, useCallback, useContext } from 'react';
import invariant from 'tiny-invariant';
import { shouldCollapseUserMessage } from '@/desktop/original-view/components/model/chat-messages/utils';
import type { ChatMessage } from '@/lib/constants';
import { handleSendMessageAtom } from '../states/chat-message';
import { selectedHistoryAtom } from '../states/states';

type ChatMessageContextType = {
  message: ChatMessage;
  isEditing: boolean;
  toggleIsEditing: () => void;
  isCollapsed: boolean;
  isCollapsible: boolean;
  toggleIsCollapsed: () => void;
};

const ChatMessageContext = createContext<ChatMessageContextType | undefined>(undefined);

type ChatMessageProviderProps = Omit<
  ChatMessageContextType,
  'isEditing' | 'toggleIsEditing' | 'isCollapsed' | 'isCollapsible' | 'toggleIsCollapsed'
> & {
  children: ReactNode;
};

export const ChatMessageProvider: React.FC<ChatMessageProviderProps> = ({ children, message }) => {
  const [isEditing, setIsEditing] = React.useState(false);
  const isCollapsible = shouldCollapseUserMessage(message);
  const [collapseState, setCollapseState] = React.useState<{
    isCollapsible: boolean;
    value: boolean;
  }>({ isCollapsible, value: isCollapsible });
  const isCollapsed =
    collapseState.isCollapsible === isCollapsible ? collapseState.value : isCollapsible;

  const toggleIsEditing = () => {
    setIsEditing((prev) => !prev);
  };

  const toggleIsCollapsed = () => {
    setCollapseState({ isCollapsible, value: !isCollapsed });
  };

  return (
    <ChatMessageContext.Provider
      value={{
        message,
        isEditing,
        toggleIsEditing,
        isCollapsed,
        isCollapsible,
        toggleIsCollapsed,
      }}
    >
      {children}
    </ChatMessageContext.Provider>
  );
};

export const useChatMessage = () => {
  const context = useContext(ChatMessageContext);
  invariant(context, 'useChatMessage must be used within a ChatMessageProvider');
  return context;
};

export const useRegenerateChatMessage = () => {
  const { message } = useChatMessage();

  const regenerate = useAtomCallback(
    useCallback(
      async (get, set) => {
        const messageId = message.id;
        const chatHistory = get(selectedHistoryAtom);
        if (!chatHistory) {
          return;
        }
        const index = chatHistory.messages.findIndex((m) => m.id === messageId);
        if (index === -1) {
          return;
        }

        const newMessages = chatHistory.messages.slice(0, index);

        set(selectedHistoryAtom, { ...chatHistory, messages: newMessages });

        await set(handleSendMessageAtom);
      },
      [message]
    )
  );

  return { regenerate };
};
