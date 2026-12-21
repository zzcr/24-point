import { computed, ref } from 'vue';
import {
  BANK_TO_SUBJECT,
  type BankId,
  type GradeBand,
  type QuestionStatus,
  type QuizQuestion,
  type QuizQuestionInput,
  type SubjectCode,
} from '@starsprout/shared';
import { adminApi } from '../api/admin';

export type TierFilter = QuizQuestion['tier'] | 'all';
export type GradeBandFilter = GradeBand | 'all';
export type StatusFilter = QuestionStatus | 'all';

export const SUBJECT_BANKS: Record<Exclude<SubjectCode, 'math'>, readonly BankId[]> = {
  geography: ['earth', 'world', 'cosmos'],
  chinese: ['chinese'],
  english: ['english'],
  history: ['history'],
  chemistry: ['chemistry'],
  biology: ['biology'],
};

const subject = ref<Exclude<SubjectCode, 'math'>>('geography');
const bank = ref<BankId>('earth');
const questions = ref<QuizQuestion[]>([]);
const version = ref(0);
const loading = ref(false);
const search = ref('');
const tierFilter = ref<TierFilter>('all');
const gradeBandFilter = ref<GradeBandFilter>('all');
const statusFilter = ref<StatusFilter>('all');

const filtered = computed(() =>
  questions.value.filter((q) => {
    if (tierFilter.value !== 'all' && q.tier !== tierFilter.value) return false;
    if (gradeBandFilter.value !== 'all' && !(q.gradeBands ?? []).includes(gradeBandFilter.value)) return false;
    if (statusFilter.value !== 'all' && (q.status ?? 'published') !== statusFilter.value) return false;
    if (!search.value.trim()) return true;
    const kw = search.value.trim().toLowerCase();
    return q.prompt.toLowerCase().includes(kw) || q.id.toLowerCase().includes(kw) || q.kind.toLowerCase().includes(kw);
  }),
);

/** 题库状态单例：按学科 → 题库 → 五维筛选与 CRUD 后自动刷新 */
export function useQuestionsStore() {
  async function load() {
    loading.value = true;
    try {
      const payload = await adminApi.loadBank(bank.value);
      version.value = payload.version;
      questions.value = payload.questions;
    } finally {
      loading.value = false;
    }
  }

  return {
    subject,
    bank,
    questions,
    version,
    loading,
    search,
    tierFilter,
    gradeBandFilter,
    statusFilter,
    filtered,
    load,
    async switchSubject(nextSubject: Exclude<SubjectCode, 'math'>) {
      subject.value = nextSubject;
      const banks = SUBJECT_BANKS[nextSubject];
      bank.value = banks[0]!;
      search.value = '';
      tierFilter.value = 'all';
      gradeBandFilter.value = 'all';
      statusFilter.value = 'all';
      await load();
    },
    async switchBank(next: BankId) {
      bank.value = next;
      const mapped = BANK_TO_SUBJECT[next];
      if (mapped !== 'math') subject.value = mapped;
      search.value = '';
      tierFilter.value = 'all';
      gradeBandFilter.value = 'all';
      statusFilter.value = 'all';
      await load();
    },
    async create(input: QuizQuestionInput) {
      await adminApi.createQuestion(bank.value, input);
      await load();
    },
    async batchImport(list: QuizQuestionInput[]) {
      await adminApi.batchImportQuestions(bank.value, list);
      await load();
    },
    async update(id: string, input: QuizQuestionInput) {
      await adminApi.updateQuestion(bank.value, id, input);
      await load();
    },
    async remove(id: string) {
      await adminApi.deleteQuestion(bank.value, id);
      await load();
    },
  };
}
