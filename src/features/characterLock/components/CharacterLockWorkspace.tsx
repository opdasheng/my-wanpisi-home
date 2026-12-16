import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crop,
  ExternalLink,
  FileDown,
  ListChecks,
  PersonStanding,
  ScanFace,
  ShieldAlert,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  CHARACTER_LOCK_ROUTES,
  CHARACTER_LOCK_STORAGE_KEY,
  CHARACTER_LOCK_TIERS,
  DIGITAL_HUMAN_STORAGE_KEY,
  buildCharacterLockAcceptance,
  buildCharacterLockFileNames,
  buildCharacterLockSteps,
  buildCharacterPackMarkdown,
  buildDigitalHumanHandoffNote,
  getCardsForTier,
  getCharacterLockRoute,
  handoffCharacterToDigitalHuman,
  parseCharacterLockPlan,
  type CharacterLockPlanState,
} from '../utils/characterLockPlan.ts';
import AnchorPackPanel from './AnchorPackPanel.tsx';

type CharacterLockWorkspaceProps = {
  onBack: () => void;
  onSendToDigitalHuman?: () => void;
};

function loadPersistedState(): CharacterLockPlanState {
  if (typeof window === 'undefined') {
    return parseCharacterLockPlan(null);
  }
  try {
    const raw = window.localStorage.getItem(CHARACTER_LOCK_STORAGE_KEY);
    return parseCharacterLockPlan(raw ? JSON.parse(raw) : null);
  } catch {
    return parseCharacterLockPlan(null);
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }
}

function CopyButton({
  copyKey,
  copiedKey,
  onCopy,
  label = '复制提示词',
}: {
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string) => void;
  label?: string;
}) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey)}
      className={cx(
        'studio-button studio-button-secondary min-h-[44px] shrink-0 px-3 py-1.5 text-xs',
        copied && 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]',
      )}
      aria-live="polite"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? '已复制' : label}
    </button>
  );
}

function PromptBlock({ text }: { text: string }) {
  return (
    <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 font-sans text-[13px] leading-6 text-[var(--studio-muted)]">
      {text}
    </pre>
  );
}

export default function CharacterLockWorkspace({
  onBack,
  onSendToDigitalHuman,
}: CharacterLockWorkspaceProps) {
  const [state, setState] = useState<CharacterLockPlanState>(loadPersistedState);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sentToDigitalHuman, setSentToDigitalHuman] = useState(false);
  const [handoffNotice, setHandoffNotice] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(CHARACTER_LOCK_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage 不可用时静默跳过，工具本身照常工作。
    }
  }, [state]);

  useEffect(() => {
    if (!copiedKey) {
      return;
    }
    const timer = window.setTimeout(() => setCopiedKey(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  const route = getCharacterLockRoute(state.routeId);
  const cards = useMemo(() => getCardsForTier(state.tierId), [state.tierId]);
  const steps = useMemo(
    () => buildCharacterLockSteps(state.tierId, state.routeId),
    [state.tierId, state.routeId],
  );
  const acceptance = useMemo(
    () => buildCharacterLockAcceptance(state.tierId),
    [state.tierId],
  );
  const fileNames = useMemo(
    () => buildCharacterLockFileNames(state.characterName, state.tierId),
    [state.characterName, state.tierId],
  );
  const checkedStepCount = steps.filter((step) =>
    state.checkedStepIds.includes(step.id),
  ).length;
  const checkedAcceptanceCount = acceptance.filter((item) =>
    state.checkedAcceptanceIds.includes(item.id),
  ).length;
  const totalChecklist = steps.length + acceptance.length;
  const checkedChecklist = checkedStepCount + checkedAcceptanceCount;

  const handleCopy = async (key: string, text: string) => {
    if (await copyText(text)) {
      setCopiedKey(key);
    }
  };

  const handleExportPack = () => {
    const markdown = buildCharacterPackMarkdown(state);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const namePart = state.characterName.trim() ? `-${state.characterName.trim()}` : '';
    anchor.href = url;
    anchor.download = `角色锁定包${namePart}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleSendToDigitalHuman = async () => {
    if (!state.characterName.trim()) {
      return;
    }
    try {
      const raw = window.localStorage.getItem(DIGITAL_HUMAN_STORAGE_KEY);
      const current = raw ? JSON.parse(raw) : null;
      window.localStorage.setItem(
        DIGITAL_HUMAN_STORAGE_KEY,
        JSON.stringify(handoffCharacterToDigitalHuman(state.characterName, current)),
      );
    } catch {
      // 写入失败就退化为复制交接说明，不假装送到，也不写坏数字人数据。
      const copied = await copyText(buildDigitalHumanHandoffNote(state));
      setHandoffNotice(
        copied
          ? '本机存储写入失败，已复制交接说明，请到数字人页手动填角色名。'
          : '本机存储写入失败，请导出角色包后到数字人页手动填角色名。',
      );
      return;
    }
    setHandoffNotice('');
    setSentToDigitalHuman(true);
    window.setTimeout(() => onSendToDigitalHuman?.(), 700);
  };

  const toggleChecked = (field: 'checkedStepIds' | 'checkedAcceptanceIds', id: string) => {
    setState((prev) => ({
      ...prev,
      [field]: prev[field].includes(id)
        ? prev[field].filter((item) => item !== id)
        : [...prev[field], id],
    }));
  };

  const renderChecklist = (
    items: typeof steps,
    field: 'checkedStepIds' | 'checkedAcceptanceIds',
  ) => (
    <div className="space-y-2">
      {items.map((item) => {
        const done = state[field].includes(item.id);
        return (
          <label
            key={item.id}
            className={cx(
              'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-[0.75rem] border px-3.5 py-3 transition-colors duration-200 ease-out',
              done
                ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
                : 'border-[var(--studio-border)] bg-transparent hover:bg-[var(--studio-surface-soft)]',
            )}
          >
            <input
              type="checkbox"
              checked={done}
              onChange={() => toggleChecked(field, item.id)}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--studio-signal)]"
            />
            <span className="min-w-0">
              <span
                className={cx(
                  'block text-sm font-semibold',
                  done
                    ? 'text-[var(--studio-muted)] line-through'
                    : 'text-[var(--studio-text)]',
                )}
              >
                {item.title}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--studio-muted)]">
                {item.detail}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );

  return (
    <StudioPage className="studio-page-wide">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <p className="studio-eyebrow">Character Lock</p>
            <h1 className="studio-page-title">角色锁定</h1>
            <p className="studio-page-description">
              导演台「选角」这一步：把同一个人锁成 FACE / BODY / HAIR 标准参考卡，
              以后每条片都拿卡当锚，脸不再一条一个样。默认走 Nano Banana 3。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onBack}
              className="studio-button studio-button-secondary min-h-[44px]"
            >
              <ArrowLeft className="h-4 w-4" />
              返回导演台
            </button>
            <button
              type="button"
              onClick={handleExportPack}
              className="studio-button studio-button-primary min-h-[44px]"
            >
              <FileDown className="h-4 w-4" />
              导出角色包.md
            </button>
            <button
              type="button"
              onClick={handleSendToDigitalHuman}
              disabled={!state.characterName.trim()}
              className="studio-button studio-button-secondary min-h-[44px] disabled:cursor-not-allowed disabled:opacity-50"
              aria-live="polite"
            >
              {sentToDigitalHuman ? (
                <Check className="h-4 w-4" />
              ) : (
                <PersonStanding className="h-4 w-4" />
              )}
              {sentToDigitalHuman ? '已送到数字人，正在打开…' : '送到数字人'}
            </button>
          </div>
        </div>

        {handoffNotice ? (
          <p className="text-sm leading-6 text-[var(--studio-muted)]" role="status">
            {handoffNotice}
          </p>
        ) : null}

        <StudioPanel className="p-4" tone="soft">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-dim)]">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
              <span className="font-semibold text-[var(--studio-text)]">先说清边界：</span>
              OneFlow 只组装提示词、清单和角色包，不直接生图，也不上传、不存储你的照片——
              参考照由你自己上传到 Gemini / ChatGPT。只用于虚构角色或本人 / 已明确授权人物，
              不做真人冒充。锁定卡是后台锚点，不是成片首帧；灰底棚拍卡天生偏精致，
              成片首帧仍按真实感标准（毛孔、碎发、生活背景）另行生成。
            </div>
          </div>
        </StudioPanel>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="min-w-0 space-y-6">
            <StudioPanel className="space-y-5 p-5">
              <div className="flex items-center gap-2">
                <ScanFace className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">
                  角色与用途档位
                </h2>
              </div>

              <label className="block min-w-0">
                <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
                  角色名
                </span>
                <input
                  className="studio-input h-11 w-full"
                  value={state.characterName}
                  onChange={(event) =>
                    setState((prev) => ({ ...prev, characterName: event.target.value }))
                  }
                  placeholder="如：创始人IP-阿圣 / 带货主播小满"
                />
              </label>

              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">
                  用途档位（按需做卡，不默认三张全做）
                </div>
                <div className="space-y-2">
                  {CHARACTER_LOCK_TIERS.map((tier) => {
                    const isActive = state.tierId === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, tierId: tier.id }))}
                        aria-pressed={isActive}
                        className={cx(
                          'min-h-[44px] w-full rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
                          isActive
                            ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
                            : 'border-[var(--studio-border)] bg-transparent hover:border-[var(--studio-border)] hover:bg-[var(--studio-surface-soft)]',
                        )}
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--studio-text)]">
                            {tier.label}
                          </span>
                          <span className="rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--studio-dim)]">
                            {tier.cardIds.join(' + ')}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-[var(--studio-muted)]">
                          {tier.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[0.75rem] border border-[var(--studio-border)] bg-transparent px-3.5 py-3 text-xs leading-5 text-[var(--studio-muted)]">
                <span className="font-semibold text-[var(--studio-text)]">参考图来源：</span>
                从侧边栏「人像素材库」选一张清晰人像，或用自己的清晰正脸照，
                然后上传到下面的生图工具。OneFlow 不接收、不存储这张照片。
              </div>
            </StudioPanel>

            <StudioPanel className="space-y-4 p-5">
              <div>
                <h2 className="text-base font-semibold text-[var(--studio-text)]">
                  生图路由
                </h2>
                <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
                  依据 2026-12-14 同一张照片、同一段提示词的同图实测：
                  Nano Banana 3 分辨率与可裁切胜出作默认，ChatGPT 身份与角度更准作第二意见。
                </p>
              </div>
              <div className="space-y-2">
                {CHARACTER_LOCK_ROUTES.map((item) => {
                  const isActive = state.routeId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setState((prev) => ({ ...prev, routeId: item.id }))}
                      aria-pressed={isActive}
                      className={cx(
                        'min-h-[44px] w-full rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
                        isActive
                          ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
                          : 'border-[var(--studio-border)] bg-transparent hover:border-[var(--studio-border)] hover:bg-[var(--studio-surface-soft)]',
                      )}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--studio-text)]">
                          {item.label}
                        </span>
                        <span className="rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--studio-dim)]">
                          {item.badge}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-[var(--studio-muted)]">
                        {item.description}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2">
                {CHARACTER_LOCK_ROUTES.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cx(
                      'studio-button min-h-[44px] px-3 py-1.5 text-xs',
                      state.routeId === item.id
                        ? 'studio-button-primary'
                        : 'studio-button-secondary',
                    )}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {item.toolLabel}
                  </a>
                ))}
              </div>
              <p className="text-xs leading-5 text-[var(--studio-dim)]">
                当前路由：{route.label}。在新窗口上传参考照，粘贴右边对应卡片的提示词，
                一张卡单独生成一次。
              </p>
            </StudioPanel>

            <StudioPanel className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <Crop className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">
                  裁格与命名
                </h2>
              </div>
              <p className="text-sm leading-6 text-[var(--studio-muted)]">
                生成后把 FACE-01 的<span className="font-semibold text-[var(--studio-text)]">正脸格 + 一张 45° 格</span>
                裁出来单独当参考图。整张 4×2 图不要直接喂给后续生成，
                每格太小、脸部细节会被稀释。版本号递增，旧版不覆盖。
              </p>
              <ul className="space-y-1.5">
                {fileNames.map((fileName) => (
                  <li
                    key={fileName}
                    className="break-all rounded-[0.5rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3 py-2 font-mono text-xs text-[var(--studio-muted)]"
                  >
                    {fileName}
                  </li>
                ))}
              </ul>
              <CopyButton
                copyKey="handoff-note"
                copiedKey={copiedKey}
                onCopy={(key) => handleCopy(key, buildDigitalHumanHandoffNote(state))}
                label="复制数字人交接说明"
              />
            </StudioPanel>
          </div>

          <div className="min-w-0 space-y-6">
            {cards.map((card) => (
              <StudioPanel key={card.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[var(--studio-text)]">
                      {card.title}
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
                      {card.purpose}
                    </p>
                  </div>
                  <CopyButton
                    copyKey={`prompt-${card.id}`}
                    copiedKey={copiedKey}
                    onCopy={(key) => handleCopy(key, card.prompt)}
                  />
                </div>
                <PromptBlock text={card.prompt} />
              </StudioPanel>
            ))}

            <StudioPanel className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-[var(--studio-dim)]" />
                  <h2 className="text-base font-semibold text-[var(--studio-text)]">
                    步骤清单
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[var(--studio-dim)]">
                  全部清单 {checkedChecklist} / {totalChecklist} 已完成
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--studio-surface-soft)]">
                <motion.div
                  className="h-full rounded-full bg-[var(--studio-signal)]"
                  initial={false}
                  animate={{
                    width:
                      totalChecklist === 0
                        ? '0%'
                        : `${(checkedChecklist / totalChecklist) * 100}%`,
                  }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                />
              </div>
              {renderChecklist(steps, 'checkedStepIds')}
            </StudioPanel>

            <StudioPanel className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--studio-text)]">
                  验收清单
                </h2>
                <span className="text-xs font-semibold text-[var(--studio-dim)]">
                  {checkedAcceptanceCount} / {acceptance.length} 已通过 · 过不了就整卡重做
                </span>
              </div>
              {renderChecklist(acceptance, 'checkedAcceptanceIds')}
            </StudioPanel>
          </div>
        </div>

        <AnchorPackPanel characterName={state.characterName} />
      </div>
    </StudioPage>
  );
}
