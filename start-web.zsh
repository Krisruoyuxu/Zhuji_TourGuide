#!/bin/zsh
# 在项目目录运行以复用原来的 H2 数据库，不写入 shell 配置。
set -eu
cd "${0:A:h}/Doc/诸暨AI+旅游知识推荐系统"
mvn -f "3-后端代码/pom.xml" clean package
if [[ -z "${TAVILY_API_KEY:-}" ]]; then
    read -rs 'TAVILY_API_KEY?Tavily Key（隐藏输入，回车跳过可只用本地）：'
    print
fi
if [[ -n "$TAVILY_API_KEY" && -z "${GROQ_API_KEY:-}" ]]; then
    read -rs 'GROQ_API_KEY?Groq Key（隐藏输入，回车跳过可只查网页）：'
    print
fi
export TAVILY_API_KEY GROQ_API_KEY
export TRIP_MODEL="${TRIP_MODEL-qwen2.5:7b}"
exec java -jar "3-后端代码/target/travel.jar"
