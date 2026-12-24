import 'dart:convert';
import 'package:http/http.dart' as http;

/// Complete REST client matching `src/utils/api.js` & `server/index.js`
/// from https://github.com/DwisunuAjiNI/fintrack-ai.git
class FinTrackApiService {
  /// Default: `http://10.0.2.2:3456` (Android Emulator -> local Express server)
  /// Use `http://localhost:3456` on iOS Simulator / Desktop, or your Vercel/Render URL.
  final String baseUrl;
  final http.Client _client;
  String? _sessionCookie;

  FinTrackApiService({
    this.baseUrl = 'https://fintrack-ai-self.vercel.app',
    http.Client? client,
  }) : _client = client ?? http.Client();

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        if (_sessionCookie != null) 'Cookie': _sessionCookie!,
      };

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    late http.Response res;

    switch (method) {
      case 'POST':
        res = await _client.post(
          uri,
          headers: _headers,
          body: body == null ? null : jsonEncode(body),
        );
        break;
      case 'PATCH':
        res = await _client.patch(
          uri,
          headers: _headers,
          body: body == null ? null : jsonEncode(body),
        );
        break;
      case 'DELETE':
        res = await _client.delete(uri, headers: _headers);
        break;
      default:
        res = await _client.get(uri, headers: _headers);
    }

    final setCookie = res.headers['set-cookie'];
    if (setCookie != null && setCookie.isNotEmpty) {
      _sessionCookie = setCookie.split(';').first;
    }

    final decoded = res.body.isEmpty
        ? <String, dynamic>{}
        : (jsonDecode(res.body) as Map<String, dynamic>);

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception(
        decoded['error'] ?? decoded['message'] ?? 'HTTP ${res.statusCode}',
      );
    }
    return decoded;
  }

  // Auth
  Future<Map<String, dynamic>> getMe() => _request('GET', '/api/auth/me');
  Future<Map<String, dynamic>> loginDemo() => _request('POST', '/api/auth/demo');
  Future<Map<String, dynamic>> logout() => _request('POST', '/api/auth/logout');
  Future<Map<String, dynamic>> disconnectGoogle() =>
      _request('POST', '/api/auth/google/disconnect');

  // Dashboard & Insights
  Future<Map<String, dynamic>> getDashboard({
    String period = 'month',
    required String date,
    String account = 'all',
  }) =>
      _request(
        'GET',
        '/api/dashboard?period=$period&date=$date&account=$account',
      );

  Future<Map<String, dynamic>> getInsights({
    String period = 'month',
    required String date,
  }) =>
      _request('GET', '/api/insights?period=$period&date=$date');

  // Transactions
  Future<Map<String, dynamic>> getTransactions({
    String search = '',
    String account = 'all',
    String type = 'all',
    String category = 'all',
  }) =>
      _request(
        'GET',
        '/api/transactions?search=$search&account=$account&type=$type&category=$category&limit=300',
      );

  Future<Map<String, dynamic>> createTransaction(Map<String, dynamic> payload) =>
      _request('POST', '/api/transactions', body: payload);

  Future<Map<String, dynamic>> updateTransaction(
    String id,
    Map<String, dynamic> payload,
  ) =>
      _request('PATCH', '/api/transactions/$id', body: payload);

  Future<Map<String, dynamic>> deleteTransaction(String id) =>
      _request('DELETE', '/api/transactions/$id');

  // Categories & Accounts
  Future<Map<String, dynamic>> getCategories() =>
      _request('GET', '/api/categories');
  Future<Map<String, dynamic>> updateCategory(
    String id,
    Map<String, dynamic> payload,
  ) =>
      _request('PATCH', '/api/categories/$id', body: payload);

  Future<Map<String, dynamic>> getAccounts() =>
      _request('GET', '/api/accounts');
  Future<Map<String, dynamic>> updateAccount(
    String id,
    Map<String, dynamic> payload,
  ) =>
      _request('PATCH', '/api/accounts/$id', body: payload);

  // Gmail Auto-Sync & Email Parser
  Future<Map<String, dynamic>> testGmail(Map<String, dynamic> payload) =>
      _request('POST', '/api/sync/test', body: payload);
  Future<Map<String, dynamic>> syncGmail() => _request('POST', '/api/sync/gmail');
  Future<Map<String, dynamic>> syncDemo() => _request('POST', '/api/sync/demo');
  Future<Map<String, dynamic>> clearDemo() =>
      _request('DELETE', '/api/sync/clear-demo');
  Future<Map<String, dynamic>> parseEmail(Map<String, dynamic> payload) =>
      _request('POST', '/api/sync/parse-email', body: payload);
  Future<Map<String, dynamic>> getSyncLogs() =>
      _request('GET', '/api/sync/logs');

  // AI Financial Agent
  Future<Map<String, dynamic>> getChatHistory() =>
      _request('GET', '/api/agent/chat');
  Future<Map<String, dynamic>> sendChat(String message) =>
      _request('POST', '/api/agent/chat', body: {'message': message});
  Future<Map<String, dynamic>> clearChat() =>
      _request('DELETE', '/api/agent/chat');

  // Settings & Phone Notification Webhook
  Future<Map<String, dynamic>> getSettings() => _request('GET', '/api/settings');
  Future<Map<String, dynamic>> updateSettings(Map<String, dynamic> payload) =>
      _request('PATCH', '/api/settings', body: payload);
  Future<Map<String, dynamic>> getWebhookConfig() =>
      _request('GET', '/api/webhook/config');
  Future<Map<String, dynamic>> regenerateWebhookToken() =>
      _request('POST', '/api/webhook/regenerate');
  Future<Map<String, dynamic>> testWebhook(Map<String, dynamic> payload) =>
      _request('POST', '/api/webhook/test', body: payload);
}
