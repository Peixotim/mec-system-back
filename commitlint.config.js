const aiReferencePattern =
  /\b(claude|anthropic|chatgpt|openai|copilot|gemini|llm|ai-generated)\b|^\s*generated (with|by)\b/im;

const noAiReference = ({ header, body, footer }) => {
  const match = [header, body, footer].filter(Boolean).join('\n').match(aiReferencePattern);
  return [
    !match,
    match ? `remove the reference to "${match[0].trim()}": commits never mention AI tools` : '',
  ];
};

const config = {
  extends: ['@commitlint/config-conventional'],
  plugins: [{ rules: { 'project/no-ai-reference': noAiReference } }],
  rules: { 'project/no-ai-reference': [2, 'always'] },
};

export default config;
