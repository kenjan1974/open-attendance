// lib/features/approvals/presentation/approval_center_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/pending_approval.dart';
import '../../../shared/utils/date_formatter.dart';
import '../../../shared/widgets/empty_state.dart';
import '../approvals_api.dart';

class ApprovalCenterScreen extends ConsumerStatefulWidget {
  const ApprovalCenterScreen({super.key});

  @override
  ConsumerState<ApprovalCenterScreen> createState() =>
      _ApprovalCenterScreenState();
}

class _ApprovalCenterScreenState extends ConsumerState<ApprovalCenterScreen>
    with SingleTickerProviderStateMixin {
  static const _historyLimit = 20;

  late final TabController _tabController;
  late final ScrollController _historyScrollController;

  final List<PendingApproval> _historyItems = [];
  List<ApprovalHistoryApplicant> _historyApplicants = [];
  int _selectedYear = _currentTaipeiYear();
  String? _selectedRequestType;
  String? _selectedApplicantId;
  int _historyPage = 1;
  int _historyTotal = 0;
  bool _historyLoading = false;
  bool _historyLoadingMore = false;
  Object? _historyError;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _historyScrollController = ScrollController()
      ..addListener(_onHistoryScroll);
    _loadHistory(reset: true);
  }

  @override
  void dispose() {
    _historyScrollController.dispose();
    _tabController.dispose();
    super.dispose();
  }

  bool get _historyHasMore => _historyItems.length < _historyTotal;

  @override
  Widget build(BuildContext context) {
    final pendingAsync = ref.watch(pendingApprovalsProvider);
    final pendingCount = pendingAsync.maybeWhen(
      data: (list) => list.length,
      orElse: () => 0,
    );

    return Scaffold(
      appBar: AppBar(
        title: const Text('簽核中心'),
        bottom: TabBar(
          controller: _tabController,
          tabs: [
            Tab(text: '待簽核${pendingCount > 0 ? ' ($pendingCount)' : ''}'),
            const Tab(text: '已簽核'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [_buildPendingList(pendingAsync), _buildHistoryList()],
      ),
    );
  }

  Widget _buildPendingList(AsyncValue<List<PendingApproval>> async) {
    return async.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Center(child: Text('載入失敗：$e')),
      data: (items) {
        if (items.isEmpty) {
          return RefreshIndicator(
            onRefresh: _refreshPending,
            child: const _EmptyApprovalList(message: '沒有待簽核的項目'),
          );
        }
        return RefreshIndicator(
          onRefresh: _refreshPending,
          child: ListView.separated(
            padding: const EdgeInsets.all(12),
            itemCount: items.length,
            separatorBuilder: (_, _) => const SizedBox(height: 8),
            itemBuilder: (_, i) => _ApprovalItemCard(
              item: items[i],
              onChanged: () async {
                await _refreshPending();
                await _loadHistory(reset: true);
              },
            ),
          ),
        );
      },
    );
  }

  Widget _buildHistoryList() {
    if (_historyLoading && _historyItems.isEmpty) {
      return Column(
        children: [
          _HistoryFilters(
            selectedYear: _selectedYear,
            selectedRequestType: _selectedRequestType,
            selectedApplicantId: _selectedApplicantId,
            applicants: _historyApplicants,
            onYearChanged: _changeHistoryYear,
            onRequestTypeChanged: (type) => _changeHistoryRequestType(type),
            onApplicantChanged: _changeHistoryApplicant,
          ),
          const Expanded(child: Center(child: CircularProgressIndicator())),
        ],
      );
    }

    if (_historyError != null && _historyItems.isEmpty) {
      return Column(
        children: [
          _HistoryFilters(
            selectedYear: _selectedYear,
            selectedRequestType: _selectedRequestType,
            selectedApplicantId: _selectedApplicantId,
            applicants: _historyApplicants,
            onYearChanged: _changeHistoryYear,
            onRequestTypeChanged: (type) => _changeHistoryRequestType(type),
            onApplicantChanged: _changeHistoryApplicant,
          ),
          Expanded(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Text('載入失敗：$_historyError'),
              ),
            ),
          ),
        ],
      );
    }

    return RefreshIndicator(
      onRefresh: () => _loadHistory(reset: true),
      child: CustomScrollView(
        controller: _historyScrollController,
        slivers: [
          SliverToBoxAdapter(
            child: _HistoryFilters(
              selectedYear: _selectedYear,
              selectedRequestType: _selectedRequestType,
              selectedApplicantId: _selectedApplicantId,
              applicants: _historyApplicants,
              onYearChanged: _changeHistoryYear,
              onRequestTypeChanged: (type) => _changeHistoryRequestType(type),
              onApplicantChanged: _changeHistoryApplicant,
            ),
          ),
          if (_historyItems.isEmpty)
            const SliverFillRemaining(
              hasScrollBody: false,
              child: EmptyState(icon: Icons.inbox_outlined, message: '尚無簽核紀錄'),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.all(12),
              sliver: SliverList.separated(
                itemCount: _historyItems.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (_, i) => _ApprovalItemCard(
                  item: _historyItems[i],
                  showActionStatus: true,
                  onChanged: () => _loadHistory(reset: true),
                ),
              ),
            ),
          SliverToBoxAdapter(
            child: _HistoryFooter(
              loading: _historyLoadingMore,
              hasMore: _historyHasMore,
              total: _historyTotal,
              visibleCount: _historyItems.length,
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _refreshPending() async {
    ref.invalidate(pendingApprovalsProvider);
    await ref.read(pendingApprovalsProvider.future);
  }

  Future<void> _changeHistoryYear(int year) async {
    if (year == _selectedYear) return;
    setState(() {
      _selectedYear = year;
      _selectedApplicantId = null;
    });
    await _loadHistory(reset: true);
  }

  Future<void> _changeHistoryRequestType(String? requestType) async {
    if (requestType == _selectedRequestType) return;
    setState(() {
      _selectedRequestType = requestType;
      _selectedApplicantId = null;
    });
    await _loadHistory(reset: true);
  }

  Future<void> _changeHistoryApplicant(String? applicantId) async {
    if (applicantId == _selectedApplicantId) return;
    setState(() => _selectedApplicantId = applicantId);
    await _loadHistory(reset: true);
  }

  Future<void> _loadHistory({required bool reset}) async {
    if (_historyLoading || _historyLoadingMore) return;

    final nextPage = reset ? 1 : _historyPage + 1;
    setState(() {
      _historyError = null;
      if (reset) {
        _historyLoading = true;
        _historyPage = 1;
        _historyTotal = 0;
        _historyItems.clear();
      } else {
        _historyLoadingMore = true;
      }
    });

    try {
      final service = ref.read(approvalsServiceProvider);
      if (reset) {
        _historyApplicants = await service.fetchApprovalHistoryApplicants(
          year: _selectedYear,
          requestType: _selectedRequestType,
        );
        if (_selectedApplicantId != null &&
            !_historyApplicants.any((a) => a.id == _selectedApplicantId)) {
          _selectedApplicantId = null;
        }
      }

      final page = await service.fetchApprovalHistory(
        ApprovalHistoryQuery(
          year: _selectedYear,
          requestType: _selectedRequestType,
          applicantId: _selectedApplicantId,
          page: nextPage,
          limit: _historyLimit,
        ),
      );

      if (!mounted) return;
      setState(() {
        _historyPage = page.page;
        _historyTotal = page.total;
        _historyItems.addAll(page.items);
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _historyError = e);
    } finally {
      if (mounted) {
        setState(() {
          _historyLoading = false;
          _historyLoadingMore = false;
        });
      }
    }
  }

  void _onHistoryScroll() {
    if (!_historyScrollController.hasClients ||
        !_historyHasMore ||
        _historyLoading ||
        _historyLoadingMore) {
      return;
    }
    final position = _historyScrollController.position;
    if (position.pixels >= position.maxScrollExtent - 240) {
      _loadHistory(reset: false);
    }
  }
}

class _HistoryFilters extends StatelessWidget {
  const _HistoryFilters({
    required this.selectedYear,
    required this.selectedRequestType,
    required this.selectedApplicantId,
    required this.applicants,
    required this.onYearChanged,
    required this.onRequestTypeChanged,
    required this.onApplicantChanged,
  });

  final int selectedYear;
  final String? selectedRequestType;
  final String? selectedApplicantId;
  final List<ApprovalHistoryApplicant> applicants;
  final ValueChanged<int> onYearChanged;
  final ValueChanged<String?> onRequestTypeChanged;
  final ValueChanged<String?> onApplicantChanged;

  @override
  Widget build(BuildContext context) {
    final years = _yearOptions();

    return Material(
      color: Theme.of(context).colorScheme.surface,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final wide = constraints.maxWidth >= 720;
            final children = [
              DropdownButtonFormField<int>(
                initialValue: selectedYear,
                decoration: const InputDecoration(
                  labelText: '年度',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                items: years
                    .map(
                      (year) =>
                          DropdownMenuItem(value: year, child: Text('$year')),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value != null && value != selectedYear) {
                    onYearChanged(value);
                  }
                },
              ),
              DropdownButtonFormField<String?>(
                initialValue: selectedRequestType,
                decoration: const InputDecoration(
                  labelText: '表單種類',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                items: const [
                  DropdownMenuItem<String?>(value: null, child: Text('全部')),
                  DropdownMenuItem<String?>(value: 'leave', child: Text('請假')),
                  DropdownMenuItem<String?>(
                    value: 'overtime',
                    child: Text('加班'),
                  ),
                  DropdownMenuItem<String?>(value: 'makeup', child: Text('補卡')),
                ],
                onChanged: (value) {
                  if (value != selectedRequestType) {
                    onRequestTypeChanged(value);
                  }
                },
              ),
              DropdownButtonFormField<String?>(
                initialValue: selectedApplicantId,
                decoration: const InputDecoration(
                  labelText: '申請人',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                items: [
                  const DropdownMenuItem<String?>(
                    value: null,
                    child: Text('全部'),
                  ),
                  ...applicants.map(
                    (applicant) => DropdownMenuItem<String?>(
                      value: applicant.id,
                      child: Text(_applicantLabel(applicant)),
                    ),
                  ),
                ],
                onChanged: (value) {
                  if (value != selectedApplicantId) {
                    onApplicantChanged(value);
                  }
                },
              ),
            ];

            if (wide) {
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _FilterField(child: children[0]),
                  _FilterField(child: children[1]),
                  _FilterField(flex: 2, child: children[2]),
                ],
              );
            }

            return Column(
              children: children
                  .map(
                    (child) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: child,
                    ),
                  )
                  .toList(),
            );
          },
        ),
      ),
    );
  }

  List<int> _yearOptions() {
    final current = _currentTaipeiYear();
    final years = <int>{current, current - 1, current - 2, selectedYear};
    final sorted = years.toList()..sort((a, b) => b.compareTo(a));
    return sorted;
  }

  static String _applicantLabel(ApprovalHistoryApplicant applicant) {
    if (applicant.employeeNo.isEmpty) return applicant.name;
    return '${applicant.name} (${applicant.employeeNo})';
  }
}

class _FilterField extends StatelessWidget {
  const _FilterField({required this.child, this.flex = 1});

  final Widget child;
  final int flex;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      flex: flex,
      child: Padding(
        padding: const EdgeInsets.only(right: 8, bottom: 8),
        child: child,
      ),
    );
  }
}

class _HistoryFooter extends StatelessWidget {
  const _HistoryFooter({
    required this.loading,
    required this.hasMore,
    required this.total,
    required this.visibleCount,
  });

  final bool loading;
  final bool hasMore;
  final int total;
  final int visibleCount;

  @override
  Widget build(BuildContext context) {
    if (loading) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 18),
        child: Center(child: CircularProgressIndicator()),
      );
    }
    if (visibleCount == 0) return const SizedBox(height: 24);
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 18),
      child: Center(
        child: Text(
          hasMore ? '已載入 $visibleCount / $total 筆' : '共 $total 筆',
          style: TextStyle(color: Colors.grey[600], fontSize: 12),
        ),
      ),
    );
  }
}

class _EmptyApprovalList extends StatelessWidget {
  const _EmptyApprovalList({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return ListView(
      children: [
        const SizedBox(height: 120),
        EmptyState(icon: Icons.inbox_outlined, message: message),
      ],
    );
  }
}

class _ApprovalItemCard extends StatelessWidget {
  const _ApprovalItemCard({
    required this.item,
    this.showActionStatus = false,
    this.onChanged,
  });

  final PendingApproval item;
  final bool showActionStatus;
  final Future<void> Function()? onChanged;

  Color _typeColor() => switch (item.requestType) {
    'leave' => const Color(0xFF1677FF),
    'overtime' => const Color(0xFFFA8C16),
    'makeup' => const Color(0xFF722ED1),
    _ => Colors.grey,
  };

  @override
  Widget build(BuildContext context) {
    final color = _typeColor();
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () async {
          final changed = await context.push<bool>(
            '/approvals/${item.requestType}/${item.id}',
          );
          if (changed == true) {
            await onChanged?.call();
          }
        },
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: color.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(color: color.withValues(alpha: 0.4)),
                    ),
                    child: Text(
                      item.requestTypeLabel,
                      style: TextStyle(
                        color: color,
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '第 ${item.currentStep} 步',
                    style: TextStyle(color: Colors.grey[600], fontSize: 12),
                  ),
                  if (showActionStatus && item.approvalStatus != null) ...[
                    const SizedBox(width: 8),
                    _ApprovalStatusChip(status: item.approvalStatus!),
                  ],
                  const Spacer(),
                  const Icon(Icons.chevron_right, color: Colors.grey),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                item.employeeName,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                item.summary,
                style: TextStyle(color: Colors.grey[700], fontSize: 13),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: 4),
              Text(
                _dateText(item),
                style: TextStyle(color: Colors.grey[500], fontSize: 12),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _dateText(PendingApproval item) {
    final actedAt = item.actedAt;
    if (showActionStatus && actedAt != null) {
      return '簽核時間 ${DateFormatter.ymdHm(actedAt)}';
    }
    return DateFormatter.ymdHm(item.createdAt);
  }
}

class _ApprovalStatusChip extends StatelessWidget {
  const _ApprovalStatusChip({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final approved = status == 'approved';
    final color = approved ? const Color(0xFF2E7D32) : const Color(0xFFC62828);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        approved ? '已核准' : '已駁回',
        style: TextStyle(
          color: color,
          fontSize: 12,
          fontWeight: FontWeight.w500,
        ),
      ),
    );
  }
}

int _currentTaipeiYear() {
  return DateTime.now().toUtc().add(const Duration(hours: 8)).year;
}
