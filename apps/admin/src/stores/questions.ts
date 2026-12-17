import { computed, ref } from 'vue';
import type { BankId, QuizQuestion, QuizQuestionInput } from '@starsprout/shared';
import { adminApi } from '../api/admin';

export type TierFilter = QuizQuestion['tier'] | 'all';

const bank = ref<BankId>('earth');
const questions = ref<QuizQuestion[]>([]);
const version = ref(0);
const loading = ref(false);
const search = ref('');
const tierFilter = ref<TierFilter>('all');

const filtered = computed(() =>
  questions.value.filter((q) => {
    if (tierFilter.value !== 'all' && q.tier !== tierFilter.value) return false;
    if (!search.value) return true;
    return q.prompt.includes(search.value) || q.id.includes(search.value);
  }),
);

/** 题库状态单例：当前题库、筛选与 CRUD 后自动刷新 */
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
    bank,
    questions,
    version,
    loading,
    search,
    tierFilter,
    filtered,
    load,
    async switchBank(next: BankId) {
      bank.value = next;
      search.value = '';
      tierFilter.value = 'all';
      await load();
    },
    async create(input: QuizQuestionInput) {
      await adminApi.createQuestion(bank.value, input);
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
