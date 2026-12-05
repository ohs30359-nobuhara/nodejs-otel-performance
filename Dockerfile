FROM node:24-alpine
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
# アプリ起動前に OTel の初期化を実行
CMD ["node", "--import", "./tracing.js", "app.js"]