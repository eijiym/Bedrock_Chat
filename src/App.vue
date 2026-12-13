<template>
    <div id="app" class="container">
        <div class="main">
            <AppHeader />
            <ChatForm />
            <PostForm />
        </div>

        <div class="history">
            <HistoryHeader />
            <HistoryList />
        </div>
    </div>
</template>

<script>
import AppHeader from './components/AppHeader.vue';
import ChatForm from './components/ChatForm.vue';
import PostForm from './components/PostForm.vue';
import HistoryHeader from './components/HistoryHeader.vue';
import HistoryList from './components/HistoryList.vue';
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";

export default {
    name: 'App',
    components: '{
        AppHeader,
        ChatForm,
        PostForm,
        HistoryHeader,
        HistoryList,
    },
    data() {
        return {
            API_BASE_URL: '',
            tableName: 'UserChatHistory',
            bucketName: 'your-chat-history-bucket',
            posts: [],
            selectedPost: null,
            currentMode: 'create',
        };
    },
    mounted() {
        this.fetchPost();
    },
    methods: {
        const ddbClient = new DynamoDBClient({});
        const docclient = DynamoDBDocumentClient.from(ddbClient);
        const s3Client = new S3Client({});

        handlePostClick(post) {
            this.selectedPost = post;
            this.currentMode = 'edit';
        },

        // DynamoDBから会話一覧取得
        async function getFirstTurnsFromDynamoDB(userId) {
            const command = new QueryCommand({
                TableName: this.tableName,
                KeyConditionExpression: "userID = :uid AND TurnNo = :tno",
                ExpressionAttributeValues: {
                    ":uid": userId,
                    ":tno": 1,
                },
                ScanIndexForward: false
            });

            const response = await docClient.send(command);
            return response.Items || [];
        },

        // DynamoDBから会話全文取得
        async function getRecentHistory(sessionId, userId) {
            const command = new QueryCommand({
                TableName: this.tableName,
                KeyConditionExpression: "sessionId = :sid AND userID = :uid",
                ExpressionAttributeValues: {
                    ":sid": sessionId,
                    ":uid": userId,
                },
                ScanIndexForward: false,
            });

            const response = await docClient.send(command);
            return response.Items || [];
        },

        // S3から会話一覧取得
        async function getFirstTurnsFromS3(userId) {
            const listCommand = new ListObjectsV2Command({
                Bucket: this.bucketName,
                Prefix: `history/${userId}/turn_1/`, // 末尾の「/」まで指定する
            });

            const listResponse = await s3Client.send(listCommand);
            const contents = listResponse.Contents || [];

            if (contents.length === 0) return [];

            const firstTurns = await Promise.all(
                contents.map(async (item) => {
                    const getCommand = new GetObjectCommand({
                        Bucket: this.bucketName,
                        Key: item.Key, // 例: "history/user_123/turn_1/sess_abc.json"
                    });
                    const response = await s3Client.send(getCommand);
                    const bodyString = await response.Body.transformToString();
                    return JSON.parse(bodyString);
                })
            );

            return firstTurns;
        }

        // S3から会話全文取得
        async function getArchivedHistory(sessionId, userId) {
            const command = new GetObjectCommand({
                Bucket: this.bucketName,
                Key: `history/${userId}/full_history/${sessionId}.json`,
            });

            try {
                const response = await s3Client.send(command);
                const responseDataStream = await response.Body.transformToString();
                return JSON.parse(responseDataStream);
            } catch (error) {
                if (error.name === "NoSuchKey") {
                    return [];
                }
                throw error;
            }
        },
    },
};
