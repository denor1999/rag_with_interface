import csv
import statistics
import sys

from rag_answer_lab import rag_answer


TESTS = [
    {
        "question": "Что такое Gradle и какие задачи он решает в тестировании?",
        "expected_keywords": ["gradle", "сборк", "зависим"],
    },
    {
        "question": "Из каких частей состоит JUnit 5?",
        "expected_keywords": ["платформ", "jupiter", "vintage"],
    },
    {
        "question": "Какие аннотации есть в JUnit 5?",
        "expected_keywords": ["@test", "@beforeeach", "@aftereach"],
    },
    {
        "question": "Чем TestNG отличается от JUnit?",
        "expected_keywords": ["xml", "групп", "зависим"],
    },
    {
        "question": "Что такое Selenium WebDriver?",
        "expected_keywords": ["webdriver", "браузер"],
    },
    {
        "question": "Какие бывают ожидания в Selenium?",
        "expected_keywords": ["явн", "неявн", "wait"],
    },
    {
        "question": "В чём преимущества Selenide над Selenium?",
        "expected_keywords": ["ожидан", "лаконич", "скриншот"],
    },
    {
        "question": "Что такое Selenoid и зачем он нужен?",
        "expected_keywords": ["docker", "изоляц", "браузер"],
    },
    {
        "question": "Какие возможности даёт Allure Report?",
        "expected_keywords": ["отчёт", "шаг", "вложен"],
    },
    {
        "question": "Что такое Allure TestOps?",
        "expected_keywords": ["tms", "тест-кейс", "управлен"],
    },
    {
        "question": "Зачем нужны Allure Notifications?",
        "expected_keywords": ["уведомл", "telegram", "slack"],
    },
    {
        "question": "Что такое Jenkins?",
        "expected_keywords": ["ci", "непрерывн", "плагин"],
    },
    {
        "question": "Что такое GitHub Actions?",
        "expected_keywords": ["github", "workflow", "yaml"],
    },
    {
        "question": "В чём разница между Jenkins и GitHub Actions?",
        "expected_keywords": ["hosting", "облак", "self-hosted"],
    },
    {
        "question": "Что такое Jira в контексте тестирования?",
        "expected_keywords": ["баг", "трекер", "дефект"],
    },
    {
        "question": "Как настроить Kubernetes-кластер для параллельного запуска тестов?",
        "expected_keywords": ["нет"],
    },
    {
        "question": "Что такое Selenoid версии 99.0 и какие у неё новые функции?",
        "expected_keywords": ["нет"],
    },
    {
        "question": "Какие новые функции появились в JUnit 6?",
        "expected_keywords": ["нет"],
    },
    {
       "question": "Что такое Playwright и как он сравнивается с Selenium?",
       "expected_keywords": ["нет"],
    },
    {
        "question": "Как настроить Allure Report для проекта на Python?",
        "expected_keywords": ["нет"],
    },
]


def keyword_score(answer, keywords):
    """
    Очень простая учебная метрика.
    Возвращает долю ключевых слов, найденных в ответе.
    """
    answer = answer.lower()

    if not keywords:
        return 0.0

    found = sum(
        1 for keyword in keywords
        if keyword.lower() in answer
    )

    return found / len(keywords)


def evaluate(k=5):
    results = []

    for number, test in enumerate(TESTS, start=1):
        result = rag_answer(
            question=test["question"],
            k=k,
        )

        score = keyword_score(
            result["answer"],
            test["expected_keywords"],
        )

        row = {
            "number": number,
            "question": test["question"],
            "answer": result["answer"],
            "score": score,
            "time": result["time"],
        }

        results.append(row)

        print("=" * 70)
        print(f"Вопрос {number}: {test['question']}")
        print(f"Ответ: {result['answer']}")
        print(f"Score: {score:.2f}")
        print(f"Time: {result['time']:.2f} sec")

    return results


def save_csv(results, filename="rag_results.csv"):
    with open(
        filename,
        "w",
        newline="",
        encoding="utf-8-sig",
    ) as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "number",
                "question",
                "answer",
                "score",
                "time",
            ],
        )

        writer.writeheader()
        writer.writerows(results)


if __name__ == "__main__":
    chunk_size = int(sys.argv[1]) if len(sys.argv) > 1 else 200
    overlap = int(sys.argv[2]) if len(sys.argv) > 2 else 50

    for k in [1, 3, 5, 10]:
        print("\n\n")
        print("#" * 70)
        print(f"TOP-K = {k}  (chunk_size={chunk_size}, overlap={overlap})")
        print("#" * 70)

        results = evaluate(k=k)

        avg_score = statistics.mean(item["score"] for item in results)
        avg_time = statistics.mean(item["time"] for item in results)

        print("\n=== ИТОГО ===")
        print(f"Top-K: {k}")
        print(f"Средний score: {avg_score:.2f}")
        print(f"Среднее время: {avg_time:.2f} sec")

        save_csv(
            results,
            filename=f"rag_results_cs{chunk_size}_ov{overlap}_k{k}.csv",
        )