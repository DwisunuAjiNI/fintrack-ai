FROM node:24-slim

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3456
ENV DATA_DIR=/var/data

RUN mkdir -p /var/data

EXPOSE 3456

CMD ["node", "server/index.js"]
