"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Drawer,
  Grid,
  Modal,
  Progress,
  Tabs,
  Upload,
  Table,
  Space,
  Tooltip,
} from "@arco-design/web-react";
import {
  IconEye,
  IconDelete,
  IconUnorderedList,
  IconImport,
  IconBgColors,
  IconApps,
} from "@arco-design/web-react/icon";
import type { UploadProps } from "@arco-design/web-react";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import type {
  BaseRow,
  WebMediaData,
  WeiboData,
  SentimentData,
} from "@/types/data";
import { MediaChannelPie } from "@/components/charts/MediaChannelPie";
import { MetricsLineChart } from "@/components/charts/MetricsLineChart";

const Row = Grid.Row;
const Col = Grid.Col;

type ViewType = "all" | "webmedia" | "weibo";

const excelDateToString = (value: unknown): string => {
  if (typeof value === "number") {
    try {
      return XLSX.SSF.format("yyyy-mm-dd hh:mm:ss", value as number);
    } catch {
      return String(value);
    }
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 19).replace("T", " ");
  }
  return value ? String(value) : "";
};

const getField = (row: Record<string, unknown>, ...keys: string[]) => {
  for (const key of keys) {
    const v = row[key];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
};

const mapRowToBase = (row: Record<string, unknown>): BaseRow => {
  const id = String(getField(row, "id", "ID")).trim() || crypto.randomUUID();

  // 随机发布时间（最近 7 天内）
  const now = Date.now();
  const randomOffsetDays = Math.floor(Math.random() * 7);
  const randomOffsetMs = randomOffsetDays * 24 * 60 * 60 * 1000;
  const randomTime =
    now - randomOffsetMs - Math.floor(Math.random() * 6 * 60 * 60 * 1000);
  const publishTime = new Date(randomTime)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");

  // 基于阅读量推导其他互动指标，让图表更平滑、更真实
  const baseViews = 1000 + Math.floor(Math.random() * 9000); // 1000 - 10000
  const viewCount = baseViews;
  const likeCount = Math.floor(viewCount * (0.05 + Math.random() * 0.15)); // 5% - 20%
  const repostCount = Math.floor(viewCount * (0.02 + Math.random() * 0.08)); // 2% - 10%
  const commentCount = Math.floor(viewCount * (0.01 + Math.random() * 0.05)); // 1% - 6%

  return {
    id,
    title: String(getField(row, "title", "标题") || ""),
    content: String(getField(row, "content", "正文") || ""),
    source: String(getField(row, "source", "站点名称") || ""),
    author: String(getField(row, "author", "文章作者") || ""),
    publishTime,
    url: String(getField(row, "url", "文章链接", "原文链接") || ""),
    viewCount,
    repostCount,
    mediaType: String(getField(row, "mediaType", "媒体渠道") || ""),
    userName: String(getField(row, "userName", "账号名称") || ""),
    likeCount,
    commentCount,
    topicTags: String(getField(row, "topicTags", "话题标签") || ""),
    location: String(
      getField(row, "location", "ip属地", "省", "国家/地区") || ""
    ),
  };
};

const baseToWebMedia = (row: BaseRow): WebMediaData => ({
  id: row.id,
  title: row.title,
  content: row.content,
  source: row.source,
  author: row.author,
  publishTime: row.publishTime,
  url: row.url,
  viewCount: row.viewCount,
  repostCount: row.repostCount,
  userName: row.userName,
  likeCount: row.likeCount,
  commentCount: row.commentCount,
  topicTags: row.topicTags,
  mediaType: row.mediaType || "网媒",
  // category: "",
  // keywords: "",
  location: row.location,
});

const baseToWeibo = (row: BaseRow): WeiboData => ({
  id: row.id,
  title: row.title,
  content: row.content,
  userName: row.userName,
  publishTime: row.publishTime,
  likeCount: row.likeCount,
  commentCount: row.commentCount,
  repostCount: row.repostCount,
  mediaType: row.mediaType || "微博",
  source: row.source,
  author: row.author,
  url: row.url,
  viewCount: row.viewCount,
  topicTags: row.topicTags,
  // isVerified: false,
  // userFollowers: 0,
  // topicTags: row.topicTags,
  location: row.location,
});

export default function DataPage() {
  const [uploading, setUploading] = useState(false);
  const [viewType, setViewType] = useState<ViewType>("all");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [webData, setWebData] = useState<WebMediaData[]>([]);
  const [weiboData, setWeiboData] = useState<WeiboData[]>([]);
  const [listData, setListData] = useState<SentimentData[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalFiles, setModalFiles] = useState<File[]>([]);
  const [modalProgress, setModalProgress] = useState(0);
  const [modalUploading, setModalUploading] = useState(false);
  const [currentFileIndex, setCurrentFileIndex] = useState(0);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailData, setDetailData] = useState<SentimentData | null>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SentimentData | null>(null);
  const [clearConfirmVisible, setClearConfirmVisible] = useState(false);
  const [clearLabel, setClearLabel] = useState<string>("");
  const [statsCollapsed, setStatsCollapsed] = useState(false);

  const metricsSeries = useMemo(() => {
    const map = new Map<
      string,
      {
        viewCount: number;
        likeCount: number;
        repostCount: number;
        commentCount: number;
      }
    >();

    const all = [...webData, ...weiboData];
    all.forEach((row) => {
      const dateKey = row.publishTime?.slice(0, 10) || "未知";
      const current = map.get(dateKey) ?? {
        viewCount: 0,
        likeCount: 0,
        repostCount: 0,
        commentCount: 0,
      };
      current.viewCount += row.viewCount || 0;
      current.likeCount += row.likeCount || 0;
      current.repostCount += row.repostCount || 0;
      current.commentCount += row.commentCount || 0;
      map.set(dateKey, current);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, ...v }));
  }, [webData, weiboData]);

  const sourceFilterOptions = useMemo(
    () =>
      Array.from(
        new Set(
          listData
            .map((row) => (row as WebMediaData).source)
            .filter((s): s is string => !!s)
        )
      ).map((s) => ({ text: s, value: s })),
    [listData]
  );

  const locationFilterOptions = useMemo(
    () =>
      Array.from(
        new Set(
          listData.map((row) => row.location).filter((s): s is string => !!s)
        )
      ).map((s) => ({ text: s, value: s })),
    [listData]
  );

  const handleModalUploadChange: UploadProps["onChange"] = (fileList) => {
    const files = fileList
      .map((item) => item.originFile as File | undefined)
      .filter((f): f is File => !!f);
    
    setModalFiles(files);
    setModalProgress(0);
    setCurrentFileIndex(0);
  };

  const refreshAll = async () => {
    setListLoading(true);
    try {
      const [web, weibo] = await Promise.all([
        db.webMedia.toArray(),
        db.weibo.toArray(),
      ]);
      setWebData(web);
      setWeiboData(weibo);
      if (viewType === "webmedia") {
        setListData(web);
      } else if (viewType === "weibo") {
        setListData(weibo);
      } else {
        setListData([...web, ...weibo]);
      }
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    void refreshAll();
  }, [viewType]);

  const handleModalOk = async () => {
    if (modalFiles.length === 0) {
      setStatus("error");
      setStatusMessage("请先选择要导入的 Excel 文件");
      return;
    }

    setModalUploading(true);
    setModalProgress(0);
    
    let successCount = 0;
    let failedCount = 0;
    const totalFiles = modalFiles.length;

    try {
      for (let i = 0; i < modalFiles.length; i++) {
        const file = modalFiles[i];
        setCurrentFileIndex(i);
        
        try {
          // 每个文件的进度分成几个阶段
          const baseProgress = (i / totalFiles) * 100;
          const fileProgress = 100 / totalFiles;
          
          setModalProgress(baseProgress + fileProgress * 0.1);
          const buffer = await file.arrayBuffer();
          
          setModalProgress(baseProgress + fileProgress * 0.4);
          const workbook = XLSX.read(buffer, { type: "array" });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
            worksheet,
            { raw: true }
          );
          
          setModalProgress(baseProgress + fileProgress * 0.7);
          const baseRows = json.map(mapRowToBase);

          const webRows: WebMediaData[] = [];
          const weiboRows: WeiboData[] = [];

          baseRows.forEach((row) => {
            const channel = row.mediaType || "";
            if (channel.includes("微博")) {
              weiboRows.push(baseToWeibo(row));
            } else {
              webRows.push(baseToWebMedia(row));
            }
          });

          if (webRows.length) {
            await db.webMedia.bulkPut(webRows);
          }
          if (weiboRows.length) {
            await db.weibo.bulkPut(weiboRows);
          }

          setModalProgress(baseProgress + fileProgress);
          successCount++;
        } catch (error) {
          console.error(`文件 ${file.name} 导入失败:`, error);
          failedCount++;
        }
      }

      setModalProgress(100);
      
      // 设置导入结果消息
      if (failedCount === 0) {
        setStatus("success");
        setStatusMessage(`成功导入 ${successCount} 个文件`);
      } else if (successCount === 0) {
        setStatus("error");
        setStatusMessage(`导入失败，${failedCount} 个文件格式错误`);
      } else {
        setStatus("success");
        setStatusMessage(`导入完成：成功 ${successCount} 个，失败 ${failedCount} 个`);
      }
      
      await refreshAll();
      setModalVisible(false);
      setModalFiles([]);
      setModalProgress(0);
      setCurrentFileIndex(0);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage("数据导入失败");
    } finally {
      setModalUploading(false);
    }
  };

  const handleModalCancel = () => {
    if (modalUploading) return;
    setModalVisible(false);
    setModalFiles([]);
    setModalProgress(0);
    setCurrentFileIndex(0);
  };

  const handleViewDetail = (record: SentimentData) => {
    setDetailData(record);
    setDetailVisible(true);
  };

  const handleDeleteClick = (record: SentimentData) => {
    setDeleteTarget(record);
    setDeleteConfirmVisible(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;

    try {
      const isWebMedia = (deleteTarget as WebMediaData).title !== undefined;
      if (isWebMedia) {
        await db.webMedia.delete(deleteTarget.id);
      } else {
        await db.weibo.delete(deleteTarget.id);
      }
      await refreshAll();
      setStatus("success");
      setStatusMessage("删除成功");
      setDeleteConfirmVisible(false);
      setDeleteTarget(null);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage("删除失败");
    }
  };

  const handleClearCurrent = () => {
    const label =
      viewType === "all"
        ? "全部数据"
        : viewType === "webmedia"
        ? "网媒数据"
        : "微博数据";
    const hasData =
      viewType === "all"
        ? webData.length + weiboData.length > 0
        : viewType === "webmedia"
        ? webData.length > 0
        : weiboData.length > 0;
    if (!hasData) {
      setStatus("error");
      setStatusMessage(`${label} 当前没有数据可清空`);
      return;
    }
    setClearLabel(label);
    setClearConfirmVisible(true);
  };

  const handleClearConfirm = async () => {
    const label = clearLabel || "当前数据";
    setUploading(true);
    try {
      if (viewType === "all" || viewType === "webmedia") {
        await db.webMedia.clear();
      }
      if (viewType === "all" || viewType === "weibo") {
        await db.weibo.clear();
      }
      await refreshAll();
      setStatus("success");
      setStatusMessage(`已清空 ${label}`);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setStatusMessage(`清空 ${label} 失败`);
    } finally {
      setUploading(false);
      setClearConfirmVisible(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <IconBgColors className="text-blue-400" />
          数据导入与管理
        </h1>
        <Button
          type="primary"
          icon={<IconImport />}
          onClick={() => {
            setModalVisible(true);
            setModalFiles([]);
            setModalProgress(0);
            setCurrentFileIndex(0);
          }}
        >
          导入数据
        </Button>
      </div>
      {status !== "idle" && (
        <Alert
          type={status === "success" ? "success" : "error"}
          content={statusMessage}
          closable
          onClose={() => setStatus("idle")}
        />
      )}
      <Tabs
        activeTab={viewType}
        onChange={(key) => setViewType(key as ViewType)}
        type="capsule"
      >
        <Tabs.TabPane key="all" title="全部" />
        <Tabs.TabPane key="webmedia" title="网媒数据" />
        <Tabs.TabPane key="weibo" title="微博数据" />
      </Tabs>

      <Row gutter={16}>
        <Col span={24}>
          <Card
            className="glass-card"
            title={
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-base font-medium text-slate-800">
                  <IconApps className="text-blue-600" />
                  <div className="flex flex-col gap-1">
                    <span>数据统计</span>
                    <span className="text-xs text-slate-500 font-normal">
                      网媒：{webData.length} 条，微博：{weiboData.length} 条
                    </span>
                  </div>
                </div>
                <Space size={8}>
                  <Button
                    size="mini"
                    type="outline"
                    className="border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 hover:bg-slate-50"
                    onClick={() => setStatsCollapsed((v) => !v)}
                  >
                    {statsCollapsed ? "展开图表" : "折叠图表"}
                  </Button>
                  <Button
                    size="mini"
                    status="danger"
                    type="outline"
                    disabled={
                      uploading ||
                      (viewType === "all"
                        ? webData.length + weiboData.length === 0
                        : viewType === "webmedia"
                        ? webData.length === 0
                        : weiboData.length === 0)
                    }
                    onClick={handleClearCurrent}
                  >
                    清空当前数据源
                  </Button>
                </Space>
              </div>
            }
            bordered={false}
          >
            {!statsCollapsed && (
              <Row gutter={16} className="text-sm">
                <Col span={12}>
                  <MediaChannelPie
                    webCount={webData.length}
                    weiboCount={weiboData.length}
                  />
                </Col>
                <Col span={12}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-700">互动趋势（按日期）</span>
                    <span className="text-xs text-slate-400">
                      聚合维度：发布时间，展示阅读量 / 点赞量 / 转发量 / 评论量
                    </span>
                  </div>
                  <MetricsLineChart data={metricsSeries} />
                </Col>
              </Row>
            )}
          </Card>
        </Col>
      </Row>

      <Card
        className="glass-card"
        title={
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-medium text-slate-800">
              <IconUnorderedList className="text-blue-600" />
              <span>数据列表</span>
            </div>
            <span className="text-xs text-slate-500">
              当前视图：
              {viewType === "all"
                ? "全部"
                : viewType === "webmedia"
                ? "网媒"
                : "微博"}
              ，共 {listData.length} 条
            </span>
          </div>
        }
        bordered={false}
      >
        <Table
          loading={listLoading}
          data={listData}
          pagination={{ pageSize: 10 }}
          rowKey="id"
          scroll={{ x: "max-content" }}
          className="bg-transparent"
          columns={[
            { title: "ID", dataIndex: "id", width: 160 },
            {
              title: "标题",
              dataIndex: "title",
              width: 200,
              ellipsis: false,
              render: (_, row) => {
                const text =
                  (row as WebMediaData).title ?? (row as WeiboData).content;
                return (
                  <div
                    style={{
                      wordBreak: "break-word",
                      whiteSpace: "normal",
                      lineHeight: "1.5",
                    }}
                  >
                    {text}
                  </div>
                );
              },
            },
            {
              title: "站点名称",
              dataIndex: "source",
              width: 140,
              sorter: (a, b) =>
                (a as WebMediaData).source.localeCompare(
                  (b as WebMediaData).source
                ),
              filters: sourceFilterOptions,
              onFilter: (value, row) => (row as WebMediaData).source === value,
            },
            {
              title: "媒体渠道",
              dataIndex: "mediaType",
              width: 100,
              render: (_, row) =>
                (row as WebMediaData).mediaType ||
                ((row as WeiboData).userName ? "微博" : ""),
            },
            {
              title: "账号名称",
              dataIndex: "userName",
              width: 140,
            },
            {
              title: "发布时间",
              dataIndex: "publishTime",
              width: 180,
              sorter: (a, b) =>
                new Date(a.publishTime).getTime() -
                new Date(b.publishTime).getTime(),
            },
            {
              title: "阅读量",
              dataIndex: "viewCount",
              width: 100,
              sorter: (a, b) =>
                (a as WebMediaData).viewCount - (b as WebMediaData).viewCount,
            },
            {
              title: "转发量",
              dataIndex: "repostCount",
              width: 100,
              sorter: (a, b) =>
                (a as WeiboData).repostCount - (b as WeiboData).repostCount,
            },
            {
              title: "点赞量",
              dataIndex: "likeCount",
              width: 100,
              sorter: (a, b) =>
                (a as WeiboData).likeCount - (b as WeiboData).likeCount,
            },
            {
              title: "评论量",
              dataIndex: "commentCount",
              width: 100,
              sorter: (a, b) =>
                (a as WeiboData).commentCount - (b as WeiboData).commentCount,
            },
            {
              title: "ip属地",
              dataIndex: "location",
              width: 140,
              filters: locationFilterOptions,
              onFilter: (value, row) => row.location === value,
            },
            {
              title: "操作",
              width: 120,
              fixed: "right" as const,
              render: (_, record) => (
                <Space size={8}>
                  <Tooltip content="查看详情">
                    <Button
                      type="text"
                      size="mini"
                      icon={<IconEye />}
                      onClick={() => handleViewDetail(record)}
                    />
                  </Tooltip>
                  <Tooltip content="删除">
                    <Button
                      type="text"
                      size="mini"
                      status="danger"
                      icon={<IconDelete />}
                      onClick={() => handleDeleteClick(record)}
                    />
                  </Tooltip>
                </Space>
              ),
            },
          ]}
        />
      </Card>
      <Modal
        title={
          <div className="flex items-center gap-2">
            <IconImport className="text-blue-500" />
            <span>批量导入数据</span>
          </div>
        }
        visible={modalVisible}
        okText={modalFiles.length > 0 ? `导入 ${modalFiles.length} 个文件` : "确认导入"}
        cancelText="取消"
        confirmLoading={modalUploading}
        onOk={handleModalOk}
        onCancel={handleModalCancel}
        maskClosable={!modalUploading}
        style={{ width: 600 }}
      >
        <div className="space-y-4">
          <div>
            <div className="mb-3 text-sm font-medium text-gray-700">
              选择 Excel 文件
            </div>
            <Upload
              drag
              multiple={true}
              showUploadList={false}
              accept=".xlsx,.xls"
              autoUpload={false}
              disabled={modalUploading}
              onChange={handleModalUploadChange}
            >
              <div className="py-8 text-center border-2 border-dashed border-blue-300 rounded-lg bg-blue-50 hover:bg-blue-100 hover:border-blue-400 transition-all">
                <IconImport className="text-3xl text-blue-500 mx-auto mb-2" />
                <div className="text-sm font-medium mb-1 text-slate-700">
                  点击或拖拽 Excel 文件到此处
                </div>
                <div className="text-xs text-slate-500">
                  支持多选，支持 .xlsx / .xls 格式
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  数据仅在本地解析，不会上传到服务器
                </div>
              </div>
            </Upload>
          </div>

          {modalFiles.length > 0 && (
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div className="mb-2 text-xs font-medium text-slate-600">
                已选择 {modalFiles.length} 个文件
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {modalFiles.map((file, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between px-3 py-2 rounded ${
                      modalUploading && index === currentFileIndex
                        ? "bg-blue-100 border border-blue-300"
                        : modalUploading && index < currentFileIndex
                        ? "bg-green-50 border border-green-200"
                        : "bg-white border border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="text-xs font-mono text-slate-500">
                        {index + 1}
                      </div>
                      <div className="text-xs text-slate-700 truncate flex-1">
                        {file.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {(file.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    {modalUploading && index === currentFileIndex && (
                      <div className="ml-2 text-xs text-blue-600 font-medium">
                        导入中...
                      </div>
                    )}
                    {modalUploading && index < currentFileIndex && (
                      <div className="ml-2 text-xs text-green-600 font-medium">
                        ✓
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {modalProgress > 0 && (
            <div className="bg-white rounded-lg p-3 border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-medium text-slate-700">导入进度</div>
                <div className="text-xs text-slate-500">
                  {modalUploading
                    ? `正在导入第 ${currentFileIndex + 1} / ${modalFiles.length} 个文件`
                    : "导入完成"}
                </div>
              </div>
              <Progress
                percent={modalProgress}
                status={modalProgress === 100 ? "success" : undefined}
              />
            </div>
          )}
        </div>
      </Modal>

      <Drawer
        title="数据详情"
        visible={detailVisible}
        width={600}
        onCancel={() => {
          setDetailVisible(false);
          setDetailData(null);
        }}
      >
        {detailData && (
          <div className="space-y-4">
            {(detailData as WebMediaData).title !== undefined ? (
              <>
                <div>
                  <div className="text-sm font-semibold mb-1">标题</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).title}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">正文</div>
                  <div className="text-sm whitespace-pre-wrap">
                    {(detailData as WebMediaData).content}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">来源</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).source}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">作者</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).author}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">发布时间</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).publishTime}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">链接</div>
                  <div className="text-sm">
                    <a
                      href={(detailData as WebMediaData).url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:underline"
                    >
                      {(detailData as WebMediaData).url}
                    </a>
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">阅读量</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).viewCount}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">转发量</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).repostCount}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">媒体渠道</div>
                  <div className="text-sm">
                    {(detailData as WebMediaData).mediaType}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-sm font-semibold mb-1">内容</div>
                  <div className="text-sm whitespace-pre-wrap">
                    {(detailData as WeiboData).content}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">用户</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).userName}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">发布时间</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).publishTime}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">点赞量</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).likeCount}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">评论量</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).commentCount}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">转发量</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).repostCount}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">ip属地</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).location}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">话题标签</div>
                  <div className="text-sm">
                    {(detailData as WeiboData).topicTags || "-"}
                  </div>
                </div>
              </>
            )}
            <div>
              <div className="text-sm font-semibold mb-1">ID</div>
              <div className="font-mono text-xs">{detailData.id}</div>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        title="确认删除"
        visible={deleteConfirmVisible}
        onOk={handleDeleteConfirm}
        onCancel={() => {
          setDeleteConfirmVisible(false);
          setDeleteTarget(null);
        }}
        okButtonProps={{
          status: "danger",
        }}
        okText="删除"
        cancelText="取消"
      >
        <div className="text-sm">确定要删除这条数据吗？此操作不可恢复。</div>
      </Modal>

      <Modal
        title="清空数据"
        visible={clearConfirmVisible}
        onOk={handleClearConfirm}
        onCancel={() => setClearConfirmVisible(false)}
        okButtonProps={{ status: "danger" }}
        okText="清空"
        cancelText="取消"
      >
        <div className="text-sm">
          当前在“
          {viewType === "all"
            ? "全部"
            : viewType === "webmedia"
            ? "网媒数据"
            : "微博数据"}
          ”标签页下，确定要清空
          {clearLabel || "当前数据"}
          吗？此操作不可恢复。
        </div>
      </Modal>
    </div>
  );
}
