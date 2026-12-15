import { iframe_events, tavern_events } from '@/function/event';
import { eventSource, extension_prompts, setExtensionPrompt } from '@sillytavern/script';
import { uuidv4 } from '@sillytavern/scripts/utils';

export type InjectionPrompt = {
  id: string;
  position: 'in_chat' | 'none';
  depth: number;

  role: 'system' | 'assistant' | 'user';
  content: string;

  filter?: (() => boolean) | (() => Promise<boolean>);
  should_scan?: boolean;
};

type injectPromptsOptions = {
  once?: boolean;
};

export function injectPrompts(prompts: InjectionPrompt[], { once = false }: injectPromptsOptions = {}) {
  const owned = prompts.map(prompt => {
    const id = prompt.id ?? uuidv4();
    setExtensionPrompt(
      id,
      prompt.content ?? '',
      prompt.position === 'none' ? -1 : 1,
      prompt.depth ?? 0,
      prompt.should_scan ?? false,
      { system: 0, user: 1, assistant: 2 }[prompt.role ?? 'system'],
      // @ts-expect-error `null` 按照实际接口是可行的
      prompt.filter ?? null,
    );
    return { id, entry: extension_prompts[id] };
  });

  const events = once ? [iframe_events.GENERATION_ENDED, tavern_events.GENERATION_ENDED, tavern_events.GENERATION_STOPPED] : [];

  let deleted = false;
  const uninject = () => {
    if (deleted) {
      return;
    }
    deleted = true;
    events.forEach(event => eventSource.removeListener(event, uninject));
    $(window).off('pagehide', uninject);
    for (const { id, entry } of owned) {
      if (extension_prompts[id] === entry) delete extension_prompts[id];
    }
  };

  events.forEach(event => eventSource.on(event, uninject));

  $(window).on('pagehide', uninject);

  return {
    uninject,
  };
}

export function uninjectPrompts(ids: string[]) {
  ids.forEach(k => {
    _.unset(extension_prompts, k);
  });
}
