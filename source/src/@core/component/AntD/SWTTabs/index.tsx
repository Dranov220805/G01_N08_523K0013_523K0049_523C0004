/**
 * SWTTabs — Tabs với lọc permission và badge prefix/suffix.
 */
import { Tabs, TabsProps } from "antd";
import SWTBadge, { BadgeColor, BadgeSize, BadgeVariant } from "../../SWTBadge";
import SWTRenderIf from "../../SWTRenderIf";

type SWTTabsProps = Omit<TabsProps, "items"> & {
  items: SWTTabItemsProps;
};

export type SWTPrefixProps = {
  value: number;
  variant?: BadgeVariant;
  color?: BadgeColor;
  size?: BadgeSize;
  icon?: React.ReactNode;
};

type AntTabItemType = NonNullable<TabsProps["items"]>[number];

export type SWTTabItemsProps = Array<
  AntTabItemType & {
    prefix?: SWTPrefixProps;
    suffix?: SWTPrefixProps;
    permission?: boolean;
  }
>;

const SWTTabs = ({ ...props }: SWTTabsProps) => {
  const filteredItems = props.items?.filter((item) => {
    if (item.permission === undefined) return true;
    return item.permission === true;
  });

  const renderItems = (): TabsProps["items"] => {
    return filteredItems.map((item, index) => ({
      ...item,
      label: (
        <span key={index} className="inline-flex items-center gap-2 flex-nowrap">
          <SWTRenderIf condition={!!item.prefix?.value || item.prefix?.value === 0}>
            <SWTBadge variant={item.prefix?.variant ?? "light"} color={item.prefix?.color ?? "primary"} size={item.prefix?.size ?? "sm"}>
              {item.prefix?.value}
            </SWTBadge>
          </SWTRenderIf>
          <SWTRenderIf condition={!!item.prefix?.icon}>{item.prefix?.icon}</SWTRenderIf>
          <span className="truncate">{item.label}</span>
          <SWTRenderIf condition={!!item.suffix?.value || item.suffix?.value === 0}>
            <SWTBadge variant={item.suffix?.variant ?? "light"} color={item.suffix?.color ?? "primary"} size={item.suffix?.size ?? "sm"}>
              {item.suffix?.value}
            </SWTBadge>
          </SWTRenderIf>
          <SWTRenderIf condition={!!item.suffix?.icon}>{item.suffix?.icon}</SWTRenderIf>
        </span>
      ),
    }));
  };

  return (
    <Tabs
      defaultActiveKey={props?.defaultActiveKey}
      activeKey={props?.activeKey}
      items={renderItems()}
      onChange={props?.onChange}
    />
  );
};

export default SWTTabs;
